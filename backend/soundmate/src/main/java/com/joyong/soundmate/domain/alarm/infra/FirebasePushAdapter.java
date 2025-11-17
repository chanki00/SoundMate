package com.joyong.soundmate.domain.alarm.infra;

import com.google.firebase.messaging.*;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;


@Service
@RequiredArgsConstructor
@Slf4j
public class FirebasePushAdapter implements SendPushPort {

    private final FirebaseMessaging messaging;

    @Override
    public void sendDataToTokens(List<String> tokens, Map<String, String> data) {
        if (tokens == null || tokens.isEmpty()) {
            log.warn("[FCM] no tokens. skip send. data={}", data);
            return;
        }

        int ok = 0, fail = 0;
        for (String token : tokens) {
            Message msg = Message.builder()
                    .putAllData(data)
                    .setAndroidConfig(AndroidConfig.builder()
                            .setPriority(AndroidConfig.Priority.HIGH)
                            .setTtl(10_000)
                            .setDirectBootOk(true)
                            .build())
                    .setToken(token)
                    .build();

            try {
                String messageId = messaging.send(msg); // 단건 전송 (배치X)
                ok++;
                log.info("[FCM] OK token={} messageId={}", token, messageId);
            } catch (Exception e) {
                fail++;
                log.warn("[FCM] FAIL token={} error={}", token, e.getMessage());
            }
        }
        log.info("[FCM] summary success={} failure={}", ok, fail);
    }
}
