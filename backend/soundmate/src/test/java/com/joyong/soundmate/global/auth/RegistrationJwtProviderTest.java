package com.joyong.soundmate.global.auth;

import com.joyong.soundmate.domain.room.enums.TokenType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RegistrationJwtProviderTest {

    private static final Logger log = LoggerFactory.getLogger(RegistrationJwtProviderTest.class);

    private static final String RAW_SECRET = "0123456789abcdef0123456789abcdef";
    private static final String SECRET = Base64.getEncoder()
            .encodeToString(RAW_SECRET.getBytes(StandardCharsets.UTF_8));
    private static final String ISSUER = "test-issuer";
    private static final Instant BASE_INSTANT = Instant.parse("2024-01-01T00:00:00Z");
    private static final Clock BASE_CLOCK = Clock.fixed(BASE_INSTANT, ZoneOffset.UTC);

    private RegistrationJwtProvider createProvider(Clock clock) {
        return new RegistrationJwtProvider(SECRET, ISSUER, clock);
    }

    @Test
    @DisplayName("JWT 발급과 파싱이 동일한 정보를 반환한다")
    void createTokenAndParse_shouldReturnClaims() {
        RegistrationJwtProvider provider = createProvider(BASE_CLOCK);

        String jwt = provider.createToken(123L, TokenType.FIREBASE, 300);
        log.info("발급된 JWT: {}", jwt);
        RegistrationTokenClaims claims = provider.parse(jwt);
        log.info("파싱 결과 -> roomId: {}, tokenType: {}, expiresAt: {}", claims.roomId(), claims.tokenType(), claims.expiresAt());

        assertThat(claims.roomId()).isEqualTo(123L);
        assertThat(claims.tokenType()).isEqualTo(TokenType.FIREBASE);
        assertThat(claims.expiresAt()).isAfter(BASE_INSTANT);
    }

    @Test
    @DisplayName("만료된 JWT는 파싱 시 예외를 발생시킨다")
    void parse_shouldFailWhenTokenExpired() {
        RegistrationJwtProvider issuingProvider = createProvider(BASE_CLOCK);
        String jwt = issuingProvider.createToken(456L, TokenType.JWT, 30);
        log.info("발급된 만료 예정 JWT: {}", jwt);

        Clock afterExpiryClock = Clock.fixed(BASE_INSTANT.plusSeconds(31), ZoneOffset.UTC);
        RegistrationJwtProvider parsingProvider = createProvider(afterExpiryClock);

        assertThatThrownBy(() -> parsingProvider.parse(jwt))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Invalid registration token");
        log.info("만료된 토큰은 예외가 발생함을 확인");
    }
}
