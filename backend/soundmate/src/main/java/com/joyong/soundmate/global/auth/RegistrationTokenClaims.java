package com.joyong.soundmate.global.auth;

import com.joyong.soundmate.domain.room.enums.TokenType;

import java.time.Instant;

public record RegistrationTokenClaims(
        Long roomId,
        TokenType tokenType,
        Instant expiresAt
) { }
