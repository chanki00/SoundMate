package com.joyong.soundmate.domain.alarm.infra;

import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.MulticastMessage;
import com.google.firebase.messaging.Notification;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class FirebasePushAdapter implements SendPushPort {

    private final FirebaseMessaging messaging;

    @Override
    public void sendToTopic(String topic, String title, String body, Map<String, String> data) {
        Message.Builder b = Message.builder()
                .setTopic(topic)
                .setNotification(Notification.builder().setTitle(title).setBody(body).build());
        if (data != null && !data.isEmpty()) b.putAllData(data);
        try { messaging.send(b.build()); } catch (Exception e) { /* log & swallow */ }
    }

    @Override
    public void sendToTokens(List<String> tokens, String title, String body, Map<String, String> data) {
        if (tokens == null || tokens.isEmpty()) return;
        MulticastMessage.Builder b = MulticastMessage.builder()
                .addAllTokens(tokens)
                .setNotification(Notification.builder().setTitle(title).setBody(body).build());
        if (data != null && !data.isEmpty()) b.putAllData(data);
        try { messaging.sendEachForMulticast(b.build()); } catch (Exception e) { /* log */ }
    }
}