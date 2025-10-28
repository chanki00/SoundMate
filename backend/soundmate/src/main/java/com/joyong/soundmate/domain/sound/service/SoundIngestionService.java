package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.dto.request.SoundDataIngestRequest;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class SoundIngestionService {

    private static final int THRESHOLD_DB = 100;
    private final SoundDataRepository soundDataRepository;
    private final RoomRepository roomRepository;
    public boolean isOverThreshold(SoundDataIngestRequest req) {
        return (req.avgDb() != null && req.avgDb() >= THRESHOLD_DB)
                || (req.startDb() != null && req.startDb() >= THRESHOLD_DB)
                || (req.peakDb() != null && req.peakDb() >= THRESHOLD_DB);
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
                .maxdB(req.peakDb())
                .build();

        // SoundType은 GPU 서버 연동 후에 추가될 예정 (현재 null)
        return soundDataRepository.save(soundData).getId();
    }
}
