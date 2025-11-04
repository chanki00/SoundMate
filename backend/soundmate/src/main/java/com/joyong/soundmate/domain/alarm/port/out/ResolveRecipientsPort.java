package com.joyong.soundmate.domain.alarm.port.out;

import java.util.List;

public interface ResolveRecipientsPort {
    List<String> resolveTokensForRoom(Long roomId);
}
