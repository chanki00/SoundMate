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
    private final UserTokenRepository userTokenRepository; // ✅ 주입
    private final ApplicationEventPublisher eventPublisher;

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

            // ✅ 방에 등록된 FIREBASE 토큰 모두 조회
            List<String> tokens = userTokenRepository.findTokensByRoomIdAndType(roomId, TokenType.FIREBASE);
            if (tokens.isEmpty()) return;

            // 요구사항: body 고정 + data.alarmType 포함
            String title = (a.getTitle() == null || a.getTitle().isBlank()) ? "Soundmate" : a.getTitle();
            String body  = (a.getBody()  == null || a.getBody().isBlank())  ? "찌르기를 보냈습니다" : a.getBody();
            Map<String, String> data = Map.of("alarmType", a.getType().name());

            sendPushPort.sendToTokens(tokens, title, body, data);
        }

        alarmRepository.save(a.toBuilder()
                .status(SendStatus.SENT)
                .sentAt(LocalDateTime.now())
                .build());
    }
}
