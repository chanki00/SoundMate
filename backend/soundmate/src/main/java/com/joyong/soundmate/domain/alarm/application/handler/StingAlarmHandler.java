package com.joyong.soundmate.domain.alarm.application.handler;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.service.AlarmService;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sting.event.StingCreatedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

import static org.springframework.transaction.event.TransactionPhase.AFTER_COMMIT;

@Component
@RequiredArgsConstructor
public class StingAlarmHandler {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private final AlarmService alarmService;

    private static final String BODY_FOR_VICTIM = "이웃이 나를 찔렀습니다.";
    private static final String BODY_FOR_STINGER_ACK = "찌르기 알림이 전달되었습니다.";

    @TransactionalEventListener(phase = AFTER_COMMIT)
    public void onStingCreated(StingCreatedEvent event) {
        event.stings().forEach(sting -> {
            Alarm alarm = Alarm.builder()
                    .type(AlarmType.STING)
                    .sender(sting.getVictimRoom())
                    .receiver(sting.getStingerRoom())
                    .body("이웃이 나를 찔렀습니다.") // DB에는 피해자 기준 문구로 저장
                    .build();
            alarmService.send(alarm);
        });
    }
}
