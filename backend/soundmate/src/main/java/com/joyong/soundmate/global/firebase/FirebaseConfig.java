package com.joyong.soundmate.global.firebase;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;

@Configuration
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
            FirebaseOptions options = FirebaseOptions.builder()
                    .setCredentials(GoogleCredentials.fromStream(serviceAccount))
                    .build();

            if (FirebaseApp.getApps().isEmpty()) {
                return FirebaseApp.initializeApp(options);
            } else {
                // 이미 초기화된 경우 첫 번째 앱 리턴
                return FirebaseApp.getInstance();
            }
        }
    }

    /** 🔑 여기! FirebaseMessaging 빈을 노출해야 @Autowired 가능 */
    @Bean
    public FirebaseMessaging firebaseMessaging(FirebaseApp firebaseApp) {
        return FirebaseMessaging.getInstance(firebaseApp);
    }
//    @PostConstruct
//    public void init() {
//        try {
//            File file = new File(firebaseConfigPath);
//            if (!file.exists()) {
//                throw new FileNotFoundException("Firebase key file not found: " + firebaseConfigPath);
//            }
//
//            FileInputStream serviceAccount = new FileInputStream(file);
//
//            FirebaseOptions options = FirebaseOptions.builder()
//                    .setCredentials(GoogleCredentials.fromStream(serviceAccount))
//                    .build();
//
//            if (FirebaseApp.getApps().isEmpty()) {
//                FirebaseApp.initializeApp(options);
//            }
//        } catch (Exception e) {
//            throw new IllegalStateException("Firebase initialization failed", e);
//        }
//    }
}