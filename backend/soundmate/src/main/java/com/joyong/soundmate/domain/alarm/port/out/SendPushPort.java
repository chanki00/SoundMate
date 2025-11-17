package com.joyong.soundmate.domain.alarm.port.out;

import java.util.List;
import java.util.Map;

public interface SendPushPort {
    void sendDataToTokens(List<String> tokens, Map<String, String> data);
}
