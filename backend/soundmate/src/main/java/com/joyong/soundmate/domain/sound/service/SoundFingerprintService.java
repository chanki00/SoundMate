package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.sound.dto.request.FingerprintPayload;
import com.joyong.soundmate.domain.sound.dto.request.SoundFingerprintBatchRequest;
import com.joyong.soundmate.domain.sound.dto.response.SoundFingerprintBatchResponse;
import com.joyong.soundmate.domain.sound.dto.response.SoundFingerprintBatchResponse.StemResult;
import com.joyong.soundmate.domain.sound.entity.Fingerprint;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundDataStem;
import com.joyong.soundmate.domain.sound.repository.FingerprintRepository;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sound.repository.SoundDataStemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SoundFingerprintService {

    private static final String STEM_HARMONIC = "harmonic";
    private static final String STEM_PERCUSSIVE = "percussive";

    private final SoundDataRepository soundDataRepository;
    private final SoundDataStemRepository soundDataStemRepository;
    private final FingerprintRepository fingerprintRepository;

    @Transactional
    public SoundFingerprintBatchResponse createFingerprints(SoundFingerprintBatchRequest request) {
        SoundData soundData = soundDataRepository.findById(request.soundDataId())
                .orElseThrow(() -> new IllegalArgumentException("SoundData not found: " + request.soundDataId()));

        SoundDataStem harmonicStem = soundDataStemRepository
                .findBySoundDataIdAndStemType(soundData.getId(), STEM_HARMONIC)
                .orElseGet(() -> soundDataStemRepository.save(newStem(soundData, STEM_HARMONIC)));
        SoundDataStem percussiveStem = soundDataStemRepository
                .findBySoundDataIdAndStemType(soundData.getId(), STEM_PERCUSSIVE)
                .orElseGet(() -> soundDataStemRepository.save(newStem(soundData, STEM_PERCUSSIVE)));

        int harmonicCount = persistFingerprints(harmonicStem, safeList(request.stems().harmonic()));
        int percussiveCount = persistFingerprints(percussiveStem, safeList(request.stems().percussive()));

        return new SoundFingerprintBatchResponse(
                soundData.getId(),
                new StemResult(harmonicStem.getId(), harmonicCount),
                new StemResult(percussiveStem.getId(), percussiveCount)
        );
    }

    private SoundDataStem newStem(SoundData soundData, String stemType) {
        return SoundDataStem.builder()
                .soundData(soundData)
                .stemType(stemType)
                .build();
    }

    private List<FingerprintPayload> safeList(List<FingerprintPayload> payloads) {
        return payloads == null ? Collections.emptyList() : payloads;
    }

    private int persistFingerprints(SoundDataStem stem, List<FingerprintPayload> payloads) {
        if (payloads.isEmpty()) {
            return 0;
        }

        List<Fingerprint> fingerprints = payloads.stream()
                .map(payload -> Fingerprint.builder()
                        .stem(stem)
                        .hashValue(payload.hashValue())
                        .timeOffset(payload.timeOffset())
                        .build())
                .toList();

        fingerprintRepository.saveAll(fingerprints);
        return fingerprints.size();
    }
}
