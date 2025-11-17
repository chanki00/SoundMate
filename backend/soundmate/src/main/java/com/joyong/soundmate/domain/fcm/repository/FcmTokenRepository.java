package com.joyong.soundmate.domain.fcm.repository;

import com.joyong.soundmate.domain.fcm.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.*;


public interface FcmTokenRepository extends JpaRepository<FcmToken, Long> {

    // roomId로 활성 토큰 조회 (연관 경로는 언더스코어 사용)
    List<FcmToken> findAllByRoom_IdAndEnabledTrue(Long roomId);

    // 토큰 단건 조회
    Optional<FcmToken> findByTokenAndEnabledTrue(String token);

    @Query("select t.token from FcmToken t where t.room.id = :roomId and t.enabled = true")
    List<String> findTokensByRoomIdEnabledTrue(Long roomId);


    Optional<FcmToken> findByToken(String token);
    Optional<FcmToken> findByRoom_IdAndToken(Long roomId, String token);
    boolean existsByRoom_IdAndToken(Long roomId, String token);
}
