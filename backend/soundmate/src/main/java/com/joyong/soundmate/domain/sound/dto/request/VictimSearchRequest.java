package com.joyong.soundmate.domain.sound.dto.request;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/**
 * 피해자 소음 신고 요청 DTO.
 * Python 측 match_victim_to_aggressors() 요청 포맷을 자바로 포팅한 형태다.
 */
public record VictimSearchRequest(
        @NotNull Long victimRoomId,
        @NotNull LocalDateTime victimTime,
        @NotNull VictimMetadata metadata,
        @NotNull VictimFingerprints fingerprints
) {

    public record VictimMetadata(@NotNull Double avgDb) {}

    public record VictimFingerprints(
            @NotNull StemFingerprints harmonic,
            @NotNull StemFingerprints percussive
    ) {
        public record StemFingerprints(@NotNull Map<String, List<Double>> hashes) {
            public Map<String, List<Double>> safeHashes() {
                return hashes == null ? Collections.emptyMap() : hashes;
            }
        }

        public Map<String, List<Double>> harmonicHashes() {
            return harmonic == null ? Collections.emptyMap() : harmonic.safeHashes();
        }

        public Map<String, List<Double>> percussiveHashes() {
            return percussive == null ? Collections.emptyMap() : percussive.safeHashes();
        }
    }
}
