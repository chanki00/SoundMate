package com.joyong.soundmate.domain.sound.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record StemFingerprintsRequest(
        @NotNull List<@Valid FingerprintPayload> harmonic,
        @NotNull List<@Valid FingerprintPayload> percussive
) {}
