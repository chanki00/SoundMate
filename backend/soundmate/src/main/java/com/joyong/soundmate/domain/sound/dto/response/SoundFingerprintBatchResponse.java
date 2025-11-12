package com.joyong.soundmate.domain.sound.dto.response;

public record SoundFingerprintBatchResponse(
        Long soundDataId,
        StemResult harmonic,
        StemResult percussive
) {

    public record StemResult(
            Long stemId,
            int fingerprintCount
    ) {}
}
