package com.joyong.soundmate.domain.alarm.application;

import com.joyong.soundmate.domain.alarm.application.event.AlarmCreatedEvent;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.entity.AlarmTarget;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import com.joyong.soundmate.domain.alarm.repository.AlarmRepository;
import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.repository.UserTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.springframework.transaction.event.TransactionPhase.AFTER_COMMIT;
@Service
@RequiredArgsConstructor
public class AlarmService {

    private final AlarmRepository alarmRepository;
    private final SendPushPort sendPushPort;
    private final UserTokenRepository userTokenRepository;
    private final ApplicationEventPublisher eventPublisher;

    // (선택) 직접 호출형 데이터 전송 메서드 — 이미 잘 작성되어 있음
    public void sendStingCreatedPush(Long victimRoomId, Long stingerRoomId, String victimLabel, String stingerLabel) {
        List<String> tokens = userTokenRepository.findTokensByRoomIdAndType(victimRoomId, TokenType.FIREBASE);

        Map<String, String> data = Map.of(
                "alarmType", "STING_CREATED",
                "victimRoomId", victimRoomId.toString(),
                "stingerRoomId", stingerRoomId.toString(),
                "victimRoomLabel", victimLabel,
                "stingerRoomLabel", stingerLabel
        );

        // ✅ notification 없이 데이터만 전송
        sendPushPort.sendDataToTokens(tokens, data);
    }

    public void send(Alarm alarm) {
        Alarm saved = alarm.toBuilder()
                .status(SendStatus.READY)
                .createdAt(LocalDateTime.now())
                .build();
        saved = alarmRepository.save(saved);
        eventPublisher.publishEvent(new AlarmCreatedEvent(saved));
    }

    @TransactionalEventListener(phase = AFTER_COMMIT)
    public void deliverAfterCommit(AlarmCreatedEvent e) {
        Alarm a = e.alarm();

        if (a.getTarget().getScope() == AlarmTarget.Scope.ROOM) {
            Long roomId = a.getTarget().getId();

            // 1) 대상 방의 FIREBASE 토큰 조회
            List<String> tokens = userTokenRepository.findTokensByRoomIdAndType(roomId, TokenType.FIREBASE);
            if (tokens.isEmpty()) return;

            // 2) 보낼 data 구성: alarm.getData() + alarmType 보강
            Map<String, String> payload = (a.getData() == null || a.getData().isEmpty())
                    ? Map.of("alarmType", a.getType().name())
                    : new java.util.HashMap<>(a.getData());

            payload.putIfAbsent("alarmType", a.getType().name());

            // 3) ✅ Data-only 전송 (title/body 사용 X)
            sendPushPort.sendDataToTokens(tokens, payload);
        }

        alarmRepository.save(a.toBuilder()
                .status(SendStatus.SENT)
                .sentAt(LocalDateTime.now())
                .build());
    }
}
