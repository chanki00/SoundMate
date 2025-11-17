package com.joyong.soundmate.domain.sting.dto.request;

import jakarta.validation.constraints.NotNull;

public record StingCreateRequest(
        @NotNull Long victimRoomId,
        @NotNull Long stingerRoomId,
        @NotNull Long avgDb,
        @NotNull Long maxDb,
        @NotNull String noiseType
) {}
