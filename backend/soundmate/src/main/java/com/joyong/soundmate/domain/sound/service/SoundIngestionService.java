package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.sound.dto.request.SoundDataIngestRequest;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class SoundIngestionService {

    private static final int THRESHOLD_DB = 100;
    private final SoundDataRepository soundDataRepository;

    public boolean isOverThreshold(SoundDataIngestRequest req) {
        return (req.avgDb() != null && req.avgDb() >= THRESHOLD_DB)
                || (req.startDb() != null && req.startDb() >= THRESHOLD_DB)
                || (req.maxDb() != null && req.maxDb() >= THRESHOLD_DB);
    }

    @Transactional
    public Long saveNoiseEvent(SoundDataIngestRequest req) {
        log.info("Persisting noise event: householdId={}, start={}, end={}, avgDb={}, maxDb={}",
                req.householdId(), req.startedAt(), req.endedAt(), req.avgDb(), req.maxDb());
        SoundData soundData = SoundData.builder()
                .householdId(req.householdId())
                .startedAt(req.startedAt())
                .endedAt(req.endedAt())
                .startdB(req.startDb())
                .avgdB(req.avgDb())
                .maxdB(req.maxDb())
                .build();

        // SoundType은 GPU 서버 연동 후에 추가될 예정 (현재 null)
        Long id = soundDataRepository.save(soundData).getId();
        log.info("Noise event persisted with id={}", id);
        return id;
    }
}
