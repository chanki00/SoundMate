package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.sound.dto.request.NoiseTypeCreateRequest;
import com.joyong.soundmate.domain.sound.dto.request.SoundTypeUpsertRequest;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundType;
import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sound.repository.SoundTypeRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;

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
    public List<Long> createNoiseType(NoiseTypeCreateRequest request) {
        SoundData soundData = soundDataRepository.findById(request.soundDataId())
                .orElseThrow(() -> new IllegalArgumentException("SoundData not found: " + request.soundDataId()));
        return request.items().stream()
                .map(item -> persistSoundType(soundData, item.type(), item.predictedValue()))
                .toList();
    }

    @Transactional
    public List<Long> upsertSoundType(SoundTypeUpsertRequest request) {
        SoundData soundData = soundDataRepository.findById(request.soundDataId())
                .orElseThrow(() -> new IllegalArgumentException("SoundData not found: " + request.soundDataId()));

        return request.items().stream()
                .map(item -> persistSoundType(soundData, item.label(), item.confidence()))
                .toList();
    }

    private Long persistSoundType(SoundData soundData, SoundLabel label, Double confidence) {
        Double normalizedConfidence = SoundType.normalizeConfidence(confidence);
        SoundType soundType = SoundType.builder()
                .soundData(soundData)
                .label(label)
                .confidence(normalizedConfidence)
                .build();
        return soundTypeRepository.save(soundType).getId();
    }
}
