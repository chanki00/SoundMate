package com.joyong.soundmate.global.auth;

import com.joyong.soundmate.domain.room.enums.TokenType;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;

@Component
public class RegistrationJwtProvider {

    private final SecretKey secretKey;
    private final Clock clock;
    private final String issuer;

    public RegistrationJwtProvider(
            @Value("${app.registration-jwt.secret}") String secret,
            @Value("${app.registration-jwt.issuer:soundmate}") String issuer,
            Clock clock
    ) {
        this.secretKey = initSecretKey(secret);
        this.clock = clock;
        this.issuer = issuer;
    }

    public String createToken(Long roomId, TokenType tokenType, long ttlSeconds) {
        Instant now = Instant.now(clock);
        Instant expiresAt = now.plusSeconds(ttlSeconds);

        return Jwts.builder()
                .setIssuer(issuer)
                .setSubject("device-registration")
                .setIssuedAt(Date.from(now))
                .setExpiration(Date.from(expiresAt))
                .claim("roomId", roomId)
                .claim("tokenType", tokenType.name())
                .setId(java.util.UUID.randomUUID().toString())
                .signWith(secretKey, SignatureAlgorithm.HS256)
                .compact();
    }

    public RegistrationTokenClaims parse(String jwt) {
        try {
            Claims claims = Jwts.parserBuilder()
                    .setSigningKey(secretKey)
                    .setClock(() -> Date.from(Instant.now(clock)))
                    .requireSubject("device-registration")
                    .build()
                    .parseClaimsJws(jwt)
                    .getBody();

            Long roomId = claims.get("roomId", Number.class).longValue();
            TokenType tokenType = TokenType.valueOf(claims.get("tokenType", String.class));
            Instant expiresAt = claims.getExpiration().toInstant();

            return new RegistrationTokenClaims(roomId, tokenType, expiresAt);
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid registration token", e);
        }
    }

    private SecretKey initSecretKey(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("Registration JWT secret must be configured");
        }
        byte[] keyBytes = decodeSecret(secret);
        if (keyBytes.length < 32) {
            throw new IllegalStateException("Registration JWT secret must be at least 32 bytes");
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }

    private byte[] decodeSecret(String secret) {
        try {
            return Decoders.BASE64.decode(secret);
        } catch (IllegalArgumentException ex) {
            return secret.getBytes(StandardCharsets.UTF_8);
        }
    }
}
