package com.joyong.soundmate.domain.room.repository;

import com.joyong.soundmate.domain.room.entity.TokenType;
import com.joyong.soundmate.domain.room.entity.UserToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserTokenRepository extends JpaRepository<UserToken, Long> {

//    List<UserToken> findByRoom_IdAndTokenType(Long roomId, TokenType tokenType);

    boolean existsByRoom_IdAndTokenTypeAndToken(Long roomId, TokenType tokenType, String token);
}