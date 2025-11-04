package com.joyong.soundmate.domain.alarm.port.out;

import java.util.List;

public interface ResolveRecipientsPort {
    String resolveTopicForRoom(Long roomId);          // e.g., "room-{id}"
    List<String> resolveTokensForUser(Long userId);   // DB에서 기기토큰 조회
}
