package com.joyong.soundmate.domain.sound.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record FingerprintPayload(
        @NotBlank String hashValue,
        @NotNull Double timeOffset
) {}
