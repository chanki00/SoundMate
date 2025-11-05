package com.joyong.soundmate.domain.alarm.service;

import com.joyong.soundmate.domain.alarm.application.event.AlarmCreatedEvent;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.entity.AlarmTarget;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import com.joyong.soundmate.domain.alarm.repository.AlarmRepository;
import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.repository.UserTokenRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.springframework.transaction.event.TransactionPhase.AFTER_COMMIT;
@Service
@RequiredArgsConstructor
@Slf4j
public class AlarmService {

    private final AlarmRepository alarmRepository;
    private final SendPushPort sendPushPort;
    private final ResolveRecipientsPort recipients;
    private final ApplicationEventPublisher eventPublisher;


    @TransactionalEventListener(phase = AFTER_COMMIT)
    public void deliverAfterCommit(AlarmCreatedEvent e) {
        Alarm a = e.alarm();

        if (a.getTarget().getScope() == AlarmTarget.Scope.ROOM) {
            Long roomId = a.getTarget().getId();

            List<String> tokens = recipients.resolveTokensForRoom(roomId);
            if (tokens == null || tokens.isEmpty()) {
                log.info("[Alarm] no recipients (roomId={})", roomId);
                markStatus(a, SendStatus.FAILED);
                return;
            }

            Map<String, String> payload = (a.getData() == null) ? new HashMap<>() : new HashMap<>(a.getData());
            payload.putIfAbsent("alarmType", a.getType().name());

            log.info("[Alarm] sending data-only push: roomId={}, tokens={}", roomId, tokens.size());
            sendPushPort.sendDataToTokens(tokens, payload);

            markStatus(a, SendStatus.SENT);
            return;
        }

        // (USER 스코프 등 확장 시 처리)
        markStatus(a, SendStatus.FAILED);
    }

    public void send(Alarm alarm) {
        var mutableData = (alarm.getData() == null) ? new java.util.HashMap<String,String>()
                : new java.util.HashMap<>(alarm.getData());

        Alarm saved = alarm.toBuilder()
                .data(mutableData)                 // 👈 불변 Map 방지
                .status(SendStatus.READY)
                .createdAt(java.time.LocalDateTime.now())
                .build();
        saved = alarmRepository.save(saved);
        eventPublisher.publishEvent(new AlarmCreatedEvent(saved));
    }

    private void markStatus(Alarm a, SendStatus status) {
        var mutableData = (a.getData() == null) ? new java.util.HashMap<String,String>()
                : new java.util.HashMap<>(a.getData());

        alarmRepository.save(a.toBuilder()
                .data(mutableData)                 // 👈 불변 Map 방지
                .status(status)
                .sentAt(status == SendStatus.SENT ? java.time.LocalDateTime.now() : a.getSentAt())
                .build());
    }
}
