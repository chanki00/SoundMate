package com.joyong.soundmate.domain.alarm.application.handler;



import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.entity.AlarmTarget;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.alarm.service.AlarmService;
import com.joyong.soundmate.domain.sting.event.StingCreatedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

import static org.springframework.transaction.event.TransactionPhase.AFTER_COMMIT;

@Component
@RequiredArgsConstructor
public class StingAlarmHandler {

    private final AlarmService alarmService;

    @TransactionalEventListener(phase = AFTER_COMMIT)
    public void onStingCreated(StingCreatedEvent event) {
        event.stings().forEach(sting -> {
            Map<String, String> data = new java.util.HashMap<>();
            data.put("alarmType", AlarmType.STING_CREATED.name());
            data.put("victimRoomId", sting.getVictimRoom().getId().toString());
            data.put("stingerRoomId", sting.getStingerRoom().getId().toString());

            Alarm alarm = Alarm.builder()
                    .type(AlarmType.STING_CREATED)
                    .target(AlarmTarget.builder()
                            .scope(AlarmTarget.Scope.ROOM)
                            .id(sting.getVictimRoom().getId())
                            .build())
                    .data(data) // 👈 가변 Map
                    .status(SendStatus.READY)
                    .build();

            alarmService.send(alarm);
        });
    }
}
