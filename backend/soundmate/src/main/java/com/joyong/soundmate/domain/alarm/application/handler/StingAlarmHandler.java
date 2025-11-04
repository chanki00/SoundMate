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
            Alarm alarm = Alarm.builder()
                    .type(AlarmType.STING_CREATED) // ① AlarmType
                    .target(AlarmTarget.builder()
                            .scope(AlarmTarget.Scope.ROOM)
                            .id(sting.getVictimRoom().getId()) // 피해세대 토픽으로 전송
                            .build())
                    .title("Soundmate")
                    .body("찌르기를 보냈습니다")         // ② 고정 본문
                    .data(Map.of("alarmType", AlarmType.STING_CREATED.name())) // ① data로도 포함
                    .status(SendStatus.READY)
                    .build();

            alarmService.send(alarm);
        });
    }
}