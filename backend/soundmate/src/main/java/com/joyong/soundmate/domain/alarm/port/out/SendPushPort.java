package com.joyong.soundmate.domain.alarm.port.out;

import java.util.List;
import java.util.Map;

public interface SendPushPort {
    void sendToTopic(String topic, String title, String body, Map<String, String> data);
    void sendToTokens(List<String> tokens, String title, String body, Map<String, String> data);
}
