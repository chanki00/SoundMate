package com.joyong.soundmate.domain.fcm.repository;

import com.joyong.soundmate.domain.fcm.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;


public interface FcmTokenRepository extends JpaRepository<FcmToken, Long> {

    // roomId로 활성 토큰 조회 (연관 경로는 언더스코어 사용)
    List<FcmToken> findAllByRoom_IdAndEnabledTrue(Long roomId);

    // 토큰 단건 조회
    Optional<FcmToken> findByTokenAndEnabledTrue(String token);

}
