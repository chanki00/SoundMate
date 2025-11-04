package com.joyong.soundmate.domain.room.service;

import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.entity.UserToken;
import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.room.repository.UserTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserTokenService {
    private final UserTokenRepository repo;
    private final RoomRepository roomRepository;

    @Transactional
    public void register(Long roomId, TokenType tokenType, String token) {
        if (repo.existsByRoom_IdAndTokenTypeAndToken(roomId, tokenType, token)) return;
        Room roomRef = roomRepository.getReferenceById(roomId); // 프록시 참조로 insert 성능 OK
        repo.save(UserToken.builder()
                .room(roomRef)
                .tokenType(tokenType) // FIREBASE
                .token(token)
                .build());
    }

    @Transactional
    public void unregister(String token) {
        repo.deleteByToken(token);
    }
}
