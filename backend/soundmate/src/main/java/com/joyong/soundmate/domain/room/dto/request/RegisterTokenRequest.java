package com.joyong.soundmate.domain.room.dto.request;

import com.joyong.soundmate.domain.room.entity.TokenType;
import jakarta.validation.constraints.NotNull;

public record RegisterTokenRequest(
        @NotNull Long roomId,
        @NotNull TokenType tokenType,   // FIREBASE or JWT
        @NotNull String token        // FIREBASE는 raw, JWT는 해시(권장)
) {}