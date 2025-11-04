package com.joyong.soundmate.domain.alarm.application.handler;


import com.joyong.soundmate.domain.alarm.application.AlarmService;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.entity.AlarmTarget;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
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

            // ✅ title, body 없이 데이터만 담아서 보냄
            Alarm alarm = Alarm.builder()
                    .type(AlarmType.STING_CREATED)
                    .target(AlarmTarget.builder()
                            .scope(AlarmTarget.Scope.ROOM)
                            .id(sting.getVictimRoom().getId())
                            .build())
                    .data(Map.of(
                            "alarmType", AlarmType.STING_CREATED.name(),
                            "victimRoomId", sting.getVictimRoom().getId().toString(),
                            "stingerRoomId", sting.getStingerRoom().getId().toString()
                    ))
                    .status(SendStatus.READY)
                    .build();

            // ✅ send() 내부에서 sendDataOnly() 방식으로 호출되도록 수정 필요
            alarmService.send(alarm);
        });
    }
}
