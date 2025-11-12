package com.joyong.soundmate.domain.alarm.application.handler;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import com.joyong.soundmate.domain.alarm.service.AlarmService;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sting.event.StingCreatedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.springframework.transaction.event.TransactionPhase.AFTER_COMMIT;

@Component
@Slf4j
@RequiredArgsConstructor
public class StingAlarmHandler {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private final AlarmService alarmService;

    private final ResolveRecipientsPort recipients;
    private final SendPushPort sender;

    @TransactionalEventListener(phase = AFTER_COMMIT)
    public void onStingCreated(StingCreatedEvent event) {
        event.stings().forEach(sting -> {
            Alarm alarm = Alarm.builder()
                    .type(AlarmType.STING)
                    .sender(sting.getStingerRoom())
                    .receiver(sting.getVictimRoom())
                    .body("이웃이 나를 찔렀습니다.") // DB에는 피해자 기준 문구로 저장
                    .build();
            Alarm saved = alarmService.send(alarm); // 저장 후 id 부여

            Long victimRoomId = saved.getReceiver().getId();
            List<String> tokens = recipients.resolveTokensForRoom(victimRoomId);

            // 3) data-only 페이로드 구성 (프론트 수신 로직과 키 일치시켜야 함)
            Map<String, String> data = new HashMap<>();
            data.put("type", saved.getType().name()); // "STING"
            data.put("alarmId", String.valueOf(saved.getAlarmId()));
            data.put("senderRoomId", String.valueOf(saved.getSender().getId()));
            data.put("receiverRoomId", String.valueOf(victimRoomId));
            data.put("body", saved.getBody() != null ? saved.getBody() : "");

            // 4) 전송 (동기 로깅 권장: FirebasePushAdapter에서 sendMulticast 동기 호출로)
            sender.sendDataToTokens(tokens, data);

            log.info("[STING] alarmId={} victim={} tokens={}", saved.getAlarmId(), victimRoomId, tokens.size());
        });
    }
}
