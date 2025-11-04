package com.joyong.soundmate.domain.alarm.infra;

import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class RecipientResolver implements ResolveRecipientsPort {
    @Override public String resolveTopicForRoom(Long roomId) { return "room-" + roomId; }
    @Override public List<String> resolveTokensForUser(Long userId) {
        // DeviceTokenRepository 등에서 조회
        return List.of(); // 구현부
    }
}