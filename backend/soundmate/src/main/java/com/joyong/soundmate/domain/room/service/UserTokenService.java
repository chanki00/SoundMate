package com.joyong.soundmate.domain.room.service;

import com.joyong.soundmate.domain.room.dto.request.DeviceRegisterRequest;
import com.joyong.soundmate.domain.room.dto.request.RegistrationTokenIssueRequest;
import com.joyong.soundmate.domain.room.dto.response.DeviceRegisterResponse;
import com.joyong.soundmate.domain.room.dto.response.RegistrationTokenIssueResponse;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.entity.UserToken;
import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.room.repository.UserTokenRepository;
import com.joyong.soundmate.global.util.RandomCodeGenerator;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Transactional
public class UserTokenService {

    private final RoomRepository roomRepository;
    private final UserTokenRepository userTokenRepository;
    private final RandomCodeGenerator randomCodeGenerator;
    private final Clock clock;

    // 등록 코드는 8자리 숫자, 만료 시간은 3분으로 고정한다.
    private static final int REGISTRATION_CODE_LENGTH = 8;
    private static final long REGISTRATION_TTL_SECONDS = 180L;

    public RegistrationTokenIssueResponse issueRegistrationToken(RegistrationTokenIssueRequest request) {
        Room room = roomRepository.findByRoomNumber(request.roomNumber())
                .orElseThrow(() -> new EntityNotFoundException("Room not found. roomNumber=" + request.roomNumber()));

        userTokenRepository.findFirstByRoom_IdAndTokenTypeAndRegistrationConsumedAtIsNull(
                        room.getId(), TokenType.JWT)
                .ifPresent(existing -> {
                    if (!existing.isRegistrationExpired(clock)) {
                        // 동일 방에서 아직 사용하지 않은 코드가 있으면 새 발급을 막는다.
                        throw new IllegalStateException("Active registration token already exists for the room");
                    }
                    // 만료된 코드는 새 코드 발급 전에 정리해 준다.
                    userTokenRepository.delete(existing);
                });

        String registrationCode = generateUniqueCode();
        LocalDateTime expiresAt = LocalDateTime.now(clock).plusSeconds(REGISTRATION_TTL_SECONDS);

        UserToken userToken = UserToken.builder()
                .room(room)
                .tokenType(TokenType.JWT)
                // 코드 자체를 해시로 보관해 유출 시 재사용을 방지한다.
                .registrationTokenHash(UserToken.hash(registrationCode))
                .registrationCode(registrationCode)
                .registrationExpiresAt(expiresAt)
                .build();

        userTokenRepository.save(userToken);
        return new RegistrationTokenIssueResponse(registrationCode, expiresAt);
    }

    public DeviceRegisterResponse registerDevice(DeviceRegisterRequest request) {
        UserToken userToken = userTokenRepository.findByRegistrationCodeAndTokenTypeAndRegistrationConsumedAtIsNull(
                        request.registrationCode(), TokenType.JWT)
                .orElseThrow(() -> new IllegalArgumentException("Registration code not found or already used"));

        // 코드가 유효하면 기기 토큰을 저장하고 FIREBASE 타입으로 전환한다.
        userToken.consumeRegistrationToken(request.registrationCode(), request.deviceToken(), clock);
        return new DeviceRegisterResponse(userToken.getRoom().getRoomNumber());
    }

    public void register(Long roomId, TokenType tokenType, String deviceToken) {
        if (userTokenRepository.existsByRoom_IdAndTokenTypeAndDeviceToken(roomId, tokenType, deviceToken)) {
            return;
        }
        Room roomRef = roomRepository.getReferenceById(roomId);
        userTokenRepository.save(UserToken.builder()
                .room(roomRef)
                .tokenType(tokenType)
                .deviceToken(deviceToken)
                .build());
    }

    public void unregister(String deviceToken) {
        userTokenRepository.deleteByDeviceToken(deviceToken);
    }

    private String generateUniqueCode() {
        for (int attempts = 0; attempts < 20; attempts++) {
            String candidate = randomCodeGenerator.generateNumericCode(REGISTRATION_CODE_LENGTH);
            var existing = userTokenRepository.findByRegistrationCodeAndTokenTypeAndRegistrationConsumedAtIsNull(
                    candidate, TokenType.JWT);
            if (existing.isEmpty()) {
                // 충돌이 없으면 즉시 사용한다.
                return candidate;
            }
        }
        throw new IllegalStateException("Failed to generate unique registration code");
    }
}
