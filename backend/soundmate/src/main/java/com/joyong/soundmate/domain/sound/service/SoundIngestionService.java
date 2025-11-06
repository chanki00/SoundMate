package com.joyong.soundmate.domain.sound.service;

import com.fasterxml.jackson.databind.ObjectMapper;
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
    private static final ObjectMapper MAPPER = new ObjectMapper();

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

            // 프론트로 넘길 최소 페이로드 (선택)
            String body = toJsonOrEmpty(Map.of(
                    "alarmType", AlarmType.SELF_WARNING.name(),
                    "roomId", String.valueOf(room.getId()),
                    "soundDataId", String.valueOf(id),
                    "startedAt", String.valueOf(soundData.getStartedAt()),
                    "endedAt", String.valueOf(soundData.getEndedAt()),
                    "maxDb", String.valueOf(max),
                    "avgDb", String.valueOf(avg)
            ));

            var alarm = Alarm.builder()
                    .type(AlarmType.SELF_WARNING)
                    .status(SendStatus.READY)     // 어차피 send()에서 덮어씀
                    .sender(room)                 // 내 방
                    .receiver(room)               // 내 방
                    .body("최대 " + max + "dB, 평균 " + avg + "dB 감지")
                    .build();

            // READY/createdAt은 AlarmService.send()에서 세팅
            alarmService.send(alarm);
        }

        return id;
    }
    // JSON 직렬화 유틸

    private String toJsonOrEmpty(Object o) {
        try { return MAPPER.writeValueAsString(o); }
        catch (Exception e) { return ""; }
    }

}