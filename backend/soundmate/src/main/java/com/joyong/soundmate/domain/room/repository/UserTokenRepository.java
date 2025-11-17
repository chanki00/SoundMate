package com.joyong.soundmate.domain.room.repository;

import com.joyong.soundmate.domain.room.entity.UserToken;
import com.joyong.soundmate.domain.room.enums.TokenType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface UserTokenRepository extends JpaRepository<UserToken, Long> {

    Optional<UserToken> findByRegistrationCodeAndTokenTypeAndRegistrationConsumedAtIsNull(
            String registrationCode,
            TokenType tokenType
    );

    List<UserToken> findAllByRegistrationExpiresAtBefore(LocalDateTime threshold);

    Optional<UserToken> findFirstByRoom_IdAndTokenTypeAndRegistrationConsumedAtIsNull(Long roomId, TokenType tokenType);
    boolean existsByRoom_IdAndTokenTypeAndDeviceToken(Long roomId, TokenType tokenType, String deviceToken);

    // 발송용: roomId + tokenType 로 "문자열 토큰"만 바로 꺼내기
    @Query("select ut.deviceToken from UserToken ut where ut.room.id = :roomId and ut.tokenType = :tokenType")
    List<String> findTokensByRoomIdAndType(Long roomId, TokenType tokenType);

    // 정리/조회용
    Optional<UserToken> findByDeviceToken(String deviceToken);
    void deleteByDeviceToken(String deviceToken);
}
