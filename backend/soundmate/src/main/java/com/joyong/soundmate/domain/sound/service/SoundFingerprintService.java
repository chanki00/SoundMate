package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.sound.dto.request.FingerprintCreateRequest;
import com.joyong.soundmate.domain.sound.dto.request.SoundStemCreateRequest;
import com.joyong.soundmate.domain.sound.entity.Fingerprint;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundDataStem;
import com.joyong.soundmate.domain.sound.repository.FingerprintRepository;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sound.repository.SoundDataStemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SoundFingerprintService {

    private final SoundDataRepository soundDataRepository;
    private final SoundDataStemRepository soundDataStemRepository;
    private final FingerprintRepository fingerprintRepository;

    @Transactional
    public Long createStem(SoundStemCreateRequest request) {
        SoundData soundData = soundDataRepository.findById(request.soundDataId())
                .orElseThrow(() -> new IllegalArgumentException("SoundData not found: " + request.soundDataId()));

        SoundDataStem stem = SoundDataStem.builder()
                .soundData(soundData)
                .stemType(request.stemType())
                .build();

        return soundDataStemRepository.save(stem).getId();
    }

    @Transactional
    public Long createFingerprint(FingerprintCreateRequest request) {
        SoundDataStem stem = soundDataStemRepository.findById(request.stemId())
                .orElseThrow(() -> new IllegalArgumentException("SoundDataStem not found: " + request.stemId()));

        Fingerprint fingerprint = Fingerprint.builder()
                .stem(stem)
                .hashValue(request.hashValue())
                .timeOffset(request.timeOffset())
                .build();

        return fingerprintRepository.save(fingerprint).getId();
    }
}
