package com.joyong.soundmate.domain.room.service;

import com.joyong.soundmate.domain.room.dto.request.DeviceRegisterRequest;
import com.joyong.soundmate.domain.room.dto.request.RegistrationTokenIssueRequest;
import com.joyong.soundmate.domain.room.dto.response.DeviceRegisterResponse;
import com.joyong.soundmate.domain.room.dto.response.RegistrationTokenIssueResponse;
import com.joyong.soundmate.domain.room.entity.Apt;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.entity.UserToken;
import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.room.repository.UserTokenRepository;
import com.joyong.soundmate.global.util.RandomCodeGenerator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserTokenServiceTest {

    private static final Logger log = LoggerFactory.getLogger(UserTokenServiceTest.class);

    @Mock
    private RoomRepository roomRepository;
    @Mock
    private UserTokenRepository userTokenRepository;
    @Mock
    private RandomCodeGenerator randomCodeGenerator;

    private Clock clock;
    private UserTokenService userTokenService;

    @BeforeEach
    void setUp() {
        clock = Clock.fixed(Instant.parse("2024-07-01T00:00:00Z"), ZoneOffset.UTC);
        userTokenService = new UserTokenService(roomRepository, userTokenRepository, randomCodeGenerator, clock);
    }

    @Test
    @DisplayName("등록 코드 발급 시 3분 만료와 8자리 코드가 생성된다")
    void issueRegistrationToken_success() {
        // given: 방이 존재하고 발급 가능한 상태다.
        var room = Room.builder()
                .id(10L)
                .roomNumber("101-1")
                .apartment(Apt.builder().id(1L).build())
                .build();

        when(roomRepository.findByRoomNumber("101-1")).thenReturn(Optional.of(room));
        when(userTokenRepository.findFirstByRoom_IdAndTokenTypeAndRegistrationConsumedAtIsNull(10L, TokenType.JWT))
                .thenReturn(Optional.empty());
        when(randomCodeGenerator.generateNumericCode(8)).thenReturn("12345678");
        when(userTokenRepository.findByRegistrationCodeAndTokenTypeAndRegistrationConsumedAtIsNull("12345678", TokenType.JWT))
                .thenReturn(Optional.empty());

        RegistrationTokenIssueResponse response = userTokenService.issueRegistrationToken(
                new RegistrationTokenIssueRequest("101-1")
        );

        assertThat(response.registrationCode()).isEqualTo("12345678");
        assertThat(response.expiresAt()).isEqualTo(LocalDateTime.now(clock).plusSeconds(180));
        log.info("발급 코드={}, 만료 시각={}", response.registrationCode(), response.expiresAt());

        // when & then: 저장된 엔티티 필드도 기대와 동일하다.
        ArgumentCaptor<UserToken> captor = ArgumentCaptor.forClass(UserToken.class);
        verify(userTokenRepository).save(captor.capture());
        UserToken saved = captor.getValue();
        assertThat(saved.getTokenType()).isEqualTo(TokenType.JWT);
        assertThat(saved.getRegistrationCode()).isEqualTo("12345678");
        assertThat(saved.getRegistrationExpiresAt()).isEqualTo(response.expiresAt());
    }

    @Test
    @DisplayName("활성화된 등록 코드가 있을 경우 발급이 거부된다")
    void issueRegistrationToken_failWhenActiveExists() {
        // given: 아직 만료되지 않은 등록 코드가 존재한다.
        var room = Room.builder()
                .id(20L)
                .roomNumber("202-2")
                .apartment(Apt.builder().id(1L).build())
                .build();

        when(roomRepository.findByRoomNumber("202-2")).thenReturn(Optional.of(room));
        UserToken activeToken = UserToken.builder()
                .tokenType(TokenType.JWT)
                .registrationCode("87654321")
                .registrationTokenHash(UserToken.hash("87654321"))
                .registrationExpiresAt(LocalDateTime.now(clock).plusSeconds(60))
                .build();
        when(userTokenRepository.findFirstByRoom_IdAndTokenTypeAndRegistrationConsumedAtIsNull(20L, TokenType.JWT))
                .thenReturn(Optional.of(activeToken));

        assertThatThrownBy(() -> userTokenService.issueRegistrationToken(new RegistrationTokenIssueRequest("202-2")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Active registration token already exists");
        log.info("활성 코드가 남아있어 발급 거부됨 (code={})", activeToken.getRegistrationCode());
    }

    @Test
    @DisplayName("등록 코드가 만료되면 새로운 코드 발급 시 기존 레코드를 삭제한다")
    void issueRegistrationToken_shouldDeleteExpired() {
        // given: 만료된 등록 코드가 이미 DB에 저장되어 있다.
        var room = Room.builder()
                .id(30L)
                .roomNumber("303-3")
                .apartment(Apt.builder().id(1L).build())
                .build();

        when(roomRepository.findByRoomNumber("303-3")).thenReturn(Optional.of(room));
        UserToken expiredToken = UserToken.builder()
                .tokenType(TokenType.JWT)
                .registrationCode("00000000")
                .registrationTokenHash(UserToken.hash("00000000"))
                .registrationExpiresAt(LocalDateTime.now(clock).minusSeconds(1))
                .build();
        when(userTokenRepository.findFirstByRoom_IdAndTokenTypeAndRegistrationConsumedAtIsNull(30L, TokenType.JWT))
                .thenReturn(Optional.of(expiredToken));

        when(randomCodeGenerator.generateNumericCode(8)).thenReturn("13572468");
        when(userTokenRepository.findByRegistrationCodeAndTokenTypeAndRegistrationConsumedAtIsNull("13572468", TokenType.JWT))
                .thenReturn(Optional.empty());

        RegistrationTokenIssueResponse response = userTokenService.issueRegistrationToken(
                new RegistrationTokenIssueRequest("303-3")
        );

        verify(userTokenRepository).delete(expiredToken);
        assertThat(response.registrationCode()).isEqualTo("13572468");
        log.info("기존 만료 코드 삭제 후 새 코드 발급: {}", response.registrationCode());
    }

    @Test
    @DisplayName("등록 코드를 사용해 기기 등록 시 FIREBASE 타입으로 전환된다")
    void registerDevice_success() {
        // given: 유효한 등록 코드가 존재한다.
        var room = Room.builder()
                .id(40L)
                .roomNumber("404-4")
                .apartment(Apt.builder().id(1L).build())
                .build();

        UserToken pendingToken = UserToken.builder()
                .tokenType(TokenType.JWT)
                .registrationCode("11223344")
                .registrationTokenHash(UserToken.hash("11223344"))
                .registrationExpiresAt(LocalDateTime.now(clock).plusSeconds(30))
                .room(room)
                .build();

        when(userTokenRepository.findByRegistrationCodeAndTokenTypeAndRegistrationConsumedAtIsNull("11223344", TokenType.JWT))
                .thenReturn(Optional.of(pendingToken));

        DeviceRegisterRequest request = new DeviceRegisterRequest(
                "11223344",
                "fcm-token",
                new DeviceRegisterRequest.DeviceInfo("android", "1.0.0")
        );

        DeviceRegisterResponse response = userTokenService.registerDevice(request);

        assertThat(pendingToken.getTokenType()).isEqualTo(TokenType.FIREBASE);
        assertThat(pendingToken.getDeviceToken()).isEqualTo("fcm-token");
        assertThat(pendingToken.getRegistrationCode()).isNull();
        assertThat(pendingToken.getRegistrationConsumedAt()).isEqualTo(LocalDateTime.now(clock));
        assertThat(response.roomNumber()).isEqualTo("404-4");
        log.info("등록 코드 소비 완료 -> tokenType={}, deviceToken={}",
                pendingToken.getTokenType(), pendingToken.getDeviceToken());
    }
}
