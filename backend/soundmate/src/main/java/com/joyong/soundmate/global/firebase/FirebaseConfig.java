package com.joyong.soundmate.global.firebase;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.auth.oauth2.ServiceAccountCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.File;
import java.io.FileInputStream;

@Configuration
@Slf4j
public class FirebaseConfig {

    @Value("${firebase.config.path}")
    private String firebaseConfigPath;

    @Bean
    public FirebaseApp firebaseApp() throws Exception {
        File file = new File(firebaseConfigPath);
        if (!file.exists()) {
            throw new IllegalStateException("Firebase key file not found: " + file.getAbsolutePath());
        }

        try (FileInputStream serviceAccount = new FileInputStream(file)) {
            GoogleCredentials creds = GoogleCredentials.fromStream(serviceAccount);

            // ▶ 서비스계정에서 projectId 추출 (null일 수도 있으니 체크)
            String projectId = null;
            if (creds instanceof ServiceAccountCredentials sac) {
                projectId = sac.getProjectId();
                log.info("🔑 ServiceAccount email={}", sac.getClientEmail());
            }

            FirebaseOptions options = FirebaseOptions.builder()
                    .setCredentials(creds)
                    .setProjectId(projectId)   // ✅ 명시적으로 설정
                    .build();

            FirebaseApp app = FirebaseApp.getApps().isEmpty()
                    ? FirebaseApp.initializeApp(options)
                    : FirebaseApp.getInstance();

            log.info("🔥 Firebase initialized - projectId={}", app.getOptions().getProjectId());
            return app;
        }
    }

    @Bean
    public FirebaseMessaging firebaseMessaging(FirebaseApp app) {
        return FirebaseMessaging.getInstance(app);
    }
}
