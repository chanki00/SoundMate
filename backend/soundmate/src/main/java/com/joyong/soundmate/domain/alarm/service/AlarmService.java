package com.joyong.soundmate.domain.alarm.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.joyong.soundmate.domain.alarm.application.event.AlarmCreatedEvent;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import com.joyong.soundmate.domain.alarm.repository.AlarmRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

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
    private final ObjectMapper objectMapper;

    private final AlarmStatusUpdater statusUpdater;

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
    public Long send(Alarm alarm) {
        log.debug("[DEBUG] AlarmService.send called");
        alarm.markReadyNow();               // createdAt, status=READY
        Alarm saved = alarmRepository.save(alarm);
        log.debug("[DEBUG] Alarm inserted id={}", saved.getAlarmId());
        eventPublisher.publishEvent(new AlarmCreatedEvent(saved)); // 이 이벤트는 또 AFTER_COMMIT에서 발송
        return saved.getAlarmId();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void deliverAfterCommit(AlarmCreatedEvent e) {
        Alarm a = e.alarm();
        Long receiverRoomId = a.getReceiver().getId();
        Long senderRoomId = a.getSender().getId();

        // 1️⃣ 피해자에게 "이웃이 나를 찔렀습니다." 푸시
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

        // 2️⃣ 찌른 사람(보낸이)에게는 "찌르기 알림이 전송되었습니다." 푸시
        var senderTokens = recipients.resolveTokensForRoom(senderRoomId);
        if (senderTokens != null && !senderTokens.isEmpty()) {
            sendPushPort.sendDataToTokens(
                    senderTokens,
                    Map.of("payload", safeJson(Map.of(
                            "alarmType", a.getType().name(),
                            "senderRoomId", String.valueOf(senderRoomId),
                            "receiverRoomId", String.valueOf(receiverRoomId),
                            "body", "찌르기 알림이 전송되었습니다."
                    )))
            );
        }

        // 상태 업데이트
        statusUpdater.update(a.getAlarmId(), SendStatus.SENT, LocalDateTime.now());

    }
    private String safeJson(Object o) {
        try { return objectMapper.writeValueAsString(o); }
        catch (Exception e) { return "{}"; }
    }
}
