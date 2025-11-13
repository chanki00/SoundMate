package com.joyong.soundmate.domain.sound.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record SoundFingerprintBatchRequest(
        @NotNull Long soundDataId,
        @NotNull @Valid StemFingerprintsRequest stems
) {}
