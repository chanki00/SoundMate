package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.sound.dto.request.SoundTypeUpsertRequest;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundType;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sound.repository.SoundTypeRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

@Service
public class SoundClassificationService {

    private final SoundDataRepository soundDataRepository;
    private final SoundTypeRepository soundTypeRepository;

    public SoundClassificationService(SoundDataRepository soundDataRepository,
                                      SoundTypeRepository soundTypeRepository) {
        this.soundDataRepository = soundDataRepository;
        this.soundTypeRepository = soundTypeRepository;
    }

    @Transactional
    public Long upsertSoundType(SoundTypeUpsertRequest req) {
        SoundData sd = soundDataRepository.findById(req.soundDataId())
                .orElseThrow(() -> new IllegalArgumentException("SoundData not found: " + req.soundDataId()));

        Long lastId = null;
        for (SoundTypeUpsertRequest.TypeItem item : req.items()) {
            SoundType st = new SoundType();
            st.setSoundData(sd);
            st.setLabel(item.label());
            st.setConfidence(item.confidence());
            lastId = soundTypeRepository.save(st).getId();
        }
        return lastId;
    }
}
