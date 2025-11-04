package com.joyong.soundmate.domain.alarm.infra;

import com.google.firebase.messaging.*;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class FirebasePushAdapter implements SendPushPort {

    private final FirebaseMessaging messaging;

    @Override
    public void sendToTokens(List<String> tokens, String title, String body, Map<String, String> data) {
        if (tokens == null || tokens.isEmpty()) return;
        MulticastMessage.Builder builder = MulticastMessage.builder()
                .addAllTokens(tokens)
                .setNotification(Notification.builder().setTitle(title).setBody(body).build());
        if (data != null && !data.isEmpty()) builder.putAllData(data);

        try {
            messaging.sendEachForMulticast(builder.build());
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
    @Override
    public void sendDataToTokens(List<String> tokens, Map<String, String> data) {
        // ✅ 포그라운드용 data-only
        var msg = MulticastMessage.builder()
                .addAllTokens(tokens)
                .putAllData(data) // Notification 미포함!
                .setAndroidConfig(AndroidConfig.builder()
                        .setPriority(AndroidConfig.Priority.HIGH)
                        .setTtl(10_000) // 10s
                        .setDirectBootOk(true)
                        .build())
                .build();
        messaging.sendMulticastAsync(msg);
    }
}
