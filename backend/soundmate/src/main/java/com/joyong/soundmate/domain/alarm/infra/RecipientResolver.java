package com.joyong.soundmate.domain.alarm.infra;

import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.repository.UserTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service @RequiredArgsConstructor
public class RecipientResolver implements ResolveRecipientsPort {
    private final UserTokenRepository repo;

    @Override
    public List<String> resolveTokensForRoom(Long roomId) {
        return repo.findTokensByRoomIdAndType(roomId, TokenType.FIREBASE);
    }
}