package com.joyong.soundmate.domain.room.entity;

import com.joyong.soundmate.domain.room.enums.TokenType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UserTokenTest {

    private static final Logger log = LoggerFactory.getLogger(UserTokenTest.class);
    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2024-06-01T00:00:00Z"), ZoneOffset.UTC);

    @Test
    @DisplayName("JWT 등록 토큰 소비 시 FIREBASE 타입으로 전환되고 기기 토큰이 저장된다")
    void consumeRegistrationToken_shouldConvertToFirebase() {
        // given: 소비 가능 상태의 등록 코드
        String rawRegistrationToken = "sample-token";
        UserToken userToken = UserToken.builder()
                .tokenType(TokenType.JWT)
                .registrationTokenHash(UserToken.hash(rawRegistrationToken))
                .registrationCode(rawRegistrationToken)
                .registrationExpiresAt(LocalDateTime.now(FIXED_CLOCK).plusMinutes(5))
                .build();

        userToken.consumeRegistrationToken(rawRegistrationToken, "fcm-device-token", FIXED_CLOCK);
        log.info("소비 후 tokenType={}, deviceToken={}", userToken.getTokenType(), userToken.getDeviceToken());

        assertThat(userToken.getTokenType()).isEqualTo(TokenType.FIREBASE);
        assertThat(userToken.getDeviceToken()).isEqualTo("fcm-device-token");
        assertThat(userToken.getRegistrationTokenHash()).isNull();
        assertThat(userToken.getRegistrationExpiresAt()).isNull();
        assertThat(userToken.getRegistrationConsumedAt())
                .isEqualTo(LocalDateTime.now(FIXED_CLOCK));
    }

    @Test
    @DisplayName("FIREBASE 타입 토큰은 소비할 수 없다")
    void consumeRegistrationToken_shouldFailIfNotJwt() {
        // given: 이미 FIREBASE로 전환된 토큰
        UserToken userToken = UserToken.builder()
                .tokenType(TokenType.FIREBASE)
                .registrationCode("123456")
                .build();

        assertThatThrownBy(() -> userToken.consumeRegistrationToken("any", "token", FIXED_CLOCK))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Only JWT tokens can be consumed");
        log.info("FIREBASE 타입 토큰 소비 시 예외 발생 확인");
    }
}
