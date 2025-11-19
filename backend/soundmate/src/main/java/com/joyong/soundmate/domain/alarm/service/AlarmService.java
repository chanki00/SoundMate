// AlarmService.java

package com.joyong.soundmate.domain.alarm.service;

import com.joyong.soundmate.domain.alarm.application.event.AlarmCreatedEvent;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import com.joyong.soundmate.domain.alarm.repository.AlarmRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class AlarmService {

    private final AlarmRepository alarmRepository;
    private final SendPushPort sendPushPort;
    private final ResolveRecipientsPort recipients;
    private final ApplicationEventPublisher eventPublisher;
    private final AlarmStatusUpdater statusUpdater;
    private final ObjectMapper objectMapper;

    @Transactional
    public int markRead(Long alarmId, Long myRoomId) {
        return alarmRepository.markReadOne(alarmId, myRoomId, LocalDateTime.now());
    }
    /** 안 읽은 개수 */
    @Transactional(readOnly = true)
    public long countUnread(Long myRoomId) {
        return alarmRepository.countByReceiver_IdAndReadFalse(myRoomId);
    }

    @Transactional
    public int markReadBulk(Collection<Long> alarmIds, Long myRoomId) {
        if (alarmIds == null || alarmIds.isEmpty()) return 0;
        return alarmRepository.markReadBulk(alarmIds, myRoomId, LocalDateTime.now());
    }


    /** 저장 + 발송 트리거: 새 트랜잭션으로 강제 */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Alarm  send(Alarm alarm) {
        log.debug("[DEBUG] AlarmService.send called");
        alarm.markReadyNow();               // createdAt, status=READY
        Alarm saved = alarmRepository.save(alarm);
        log.debug("[DEBUG] Alarm inserted id={}", saved.getAlarmId());
        eventPublisher.publishEvent(new AlarmCreatedEvent(saved)); // 이 이벤트는 또 AFTER_COMMIT에서 발송
        return saved;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void deliverAfterCommit(AlarmCreatedEvent e) {
        Alarm a = e.alarm();
        AlarmType alarmType = a.getType();
        Long receiverRoomId = a.getReceiver().getId();
        Long senderRoomId = a.getSender().getId();

        if (alarmType == AlarmType.STING) {
            log.debug("[STING] push skipped in AlarmService; handled by StingAlarmHandler. alarmId={}", a.getAlarmId());
            statusUpdater.update(a.getAlarmId(), SendStatus.SENT, LocalDateTime.now());
            return;
        }

        var victimTokens = recipients.resolveTokensForRoom(receiverRoomId);
        if (victimTokens != null && !victimTokens.isEmpty()) {
            sendPushPort.sendDataToTokens(
                    victimTokens,
                    Map.of("payload", safeJson(Map.of(
                            "alarmType", a.getType().name(),
                            "senderRoomId", String.valueOf(senderRoomId),
                            "receiverRoomId", String.valueOf(receiverRoomId),
                            "body", "이웃이 나를 찔렀습니다."
                    )))
            );
        }


        // SELF_WARNING 타입 처리: 자기 자신에게만 푸시 전송
        if (alarmType == AlarmType.SELF_WARNING) {
            var tokens = recipients.resolveTokensForRoom(receiverRoomId);
            if (tokens != null && !tokens.isEmpty()) {
                // FCM data 필드는 평탄한 키-값 쌍이어야 함 (JSON 문자열이 아닌)
                // StingAlarmHandler와 동일한 구조로 맞춤
                Map<String, String> data = new java.util.HashMap<>();
                data.put("alarmType", a.getType().name());
                data.put("senderRoomId", String.valueOf(senderRoomId));
                data.put("receiverRoomId", String.valueOf(receiverRoomId));
                data.put("body", a.getBody() != null ? a.getBody() : "내 소음 경고가 감지되었습니다.");

                sendPushPort.sendDataToTokens(tokens, data);
                log.info("[SELF_WARNING] alarmId={} roomId={} tokens={}", a.getAlarmId(), receiverRoomId, tokens.size());
            }
        }
        // STING 타입은 StingAlarmHandler에서 이미 처리하므로 여기서는 건너뜀
        // (중복 전송 방지)

        // 상태 업데이트
        statusUpdater.update(a.getAlarmId(), SendStatus.SENT, LocalDateTime.now());
    }
    private String safeJson(Object o) {
        try { return objectMapper.writeValueAsString(o); }
        catch (Exception e) { return "{}"; }
    }

}
