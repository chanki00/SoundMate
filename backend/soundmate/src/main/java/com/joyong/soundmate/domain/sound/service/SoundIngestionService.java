package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.entity.AlarmTarget;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.alarm.service.AlarmService;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.dto.request.SoundDataIngestRequest;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.event.NoiseEventCreatedEvent;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class SoundIngestionService {

    private static final long THRESHOLD_DB = 40L;   // 저장 기준
    private static final long SELF_ALERT_DB = 55L;  // 자가 경고 기준
    private final AlarmService alarmService;

    private final SoundDataRepository soundDataRepository;
    private final RoomRepository roomRepository;
    private final ApplicationEventPublisher publisher;
    public boolean isOverThreshold(SoundDataIngestRequest req) {
        return (req.avgDb() != null && req.avgDb() >= THRESHOLD_DB)
                || (req.startDb() != null && req.startDb() >= THRESHOLD_DB)
                || (req.maxDb() != null && req.maxDb() >= THRESHOLD_DB);
    }

    @Transactional
    public Long saveNoiseEvent(SoundDataIngestRequest req) {
        Room room = roomRepository.getReferenceById(req.roomId());
        SoundData soundData = SoundData.builder()
                .room(room)
                .startedAt(req.startedAt())
                .endedAt(req.endedAt())
                .startdB(req.startDb())
                .avgdB(req.avgDb())
                .maxdB(req.maxDb())
                .build();

        // SoundType은 GPU 서버 연동 후에 추가될 예정 (현재 null)
        Long id = soundDataRepository.save(soundData).getId();
        log.info("Noise event persisted with id={}", id);

        long max = soundData.getMaxdB() == null ? 0L : soundData.getMaxdB();
        long avg = soundData.getAvgdB() == null ? 0L : soundData.getAvgdB();
        if (max >= SELF_ALERT_DB || avg >= SELF_ALERT_DB) {
            var alarm = Alarm.builder()
                    .type(AlarmType.SELF_REMINDER) // 이미 정의돼 있음
                    .target(AlarmTarget.builder()
                            .scope(AlarmTarget.Scope.ROOM)
                            .id(room.getId())        // 내 기기로 보냄
                            .build())
                    // title/body 없이 data-only
                    .data(Map.of(
                            "alarmType", AlarmType.SELF_REMINDER.name(),
                            "roomId", String.valueOf(room.getId()),
                            "soundDataId", String.valueOf(id),
                            "startedAt", String.valueOf(soundData.getStartedAt()),
                            "endedAt", String.valueOf(soundData.getEndedAt()),
                            "maxDb", String.valueOf(max),
                            "avgDb", String.valueOf(avg)
                    ))
                    .status(SendStatus.READY)
                    .build();

            alarmService.send(alarm); // 내부에서 저장 + AFTER_COMMIT 전송
        }
        return id;
    }
}