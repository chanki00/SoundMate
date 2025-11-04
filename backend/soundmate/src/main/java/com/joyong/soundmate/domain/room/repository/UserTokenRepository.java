package com.joyong.soundmate.domain.room.repository;

import com.joyong.soundmate.domain.room.entity.UserToken;
import com.joyong.soundmate.domain.room.enums.TokenType;
import org.springframework.data.jpa.repository.JpaRepository;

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
}
