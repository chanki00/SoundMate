package com.joyong.soundmate.domain.alarm.infra;

import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import com.joyong.soundmate.domain.fcm.entity.FcmToken;
import com.joyong.soundmate.domain.fcm.repository.FcmTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service @RequiredArgsConstructor
public class RecipientResolver implements ResolveRecipientsPort {
    private final FcmTokenRepository fcmRepo;

    @Override
    public List<String> resolveTokensForRoom(Long roomId) {
        return fcmRepo.findTokensByRoomIdEnabledTrue(roomId);
    }
}