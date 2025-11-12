package com.joyong.soundmate.domain.sound.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record FingerprintCreateRequest(
        @NotNull Long stemId,
        @NotBlank String hashValue,
        @NotNull Double timeOffset
) {}
