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
    private final RoomRepository roomRepository;

    @TransactionalEventListener(phase = AFTER_COMMIT)
    public void onStingCreated(StingCreatedEvent event) {
        System.out.println("[DEBUG] StingAlarmHandler invoked. size=" + event.stings().size());
        event.stings().forEach(sting -> {
            System.out.println("[DEBUG] create Alarm => stinger=" + sting.getStingerRoom().getId() +
                    " victim=" + sting.getVictimRoom().getId());
            Alarm alarm = Alarm.builder()
                    .type(AlarmType.SELF_WARNING)
                    .sender(sting.getStingerRoom())
                    .receiver(sting.getVictimRoom())
                    .body("이웃이 찔렀습니다")
                    .build();
            alarmService.send(alarm);
        });
    }
    private String toJsonOrEmpty(Object o) {
        try { return MAPPER.writeValueAsString(o); }
        catch (JsonProcessingException e) { return ""; }
    }
}
