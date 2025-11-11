// domain/fcm/service/FcmTokenService.java
package com.joyong.soundmate.domain.fcm.service;

import com.joyong.soundmate.domain.fcm.dto.FcmTokenDtos.*;
import com.joyong.soundmate.domain.fcm.entity.FcmToken;
import com.joyong.soundmate.domain.fcm.repository.FcmTokenRepository;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class FcmTokenService {

    private final FcmTokenRepository fcmTokenRepository;
    private final RoomRepository roomRepository;

    @Transactional
    public Response registerOrEnable(RegisterRequest req) {
        Room room = roomRepository.findById(req.roomId())
                .orElseThrow(() -> new IllegalArgumentException("Room not found: " + req.roomId()));

        // 같은 token이 이미 존재하면 enable=true로 전환(멱등)
        var existing = fcmTokenRepository.findByTokenAndEnabledTrue(req.token())
                .orElseGet(() -> fcmTokenRepository.findById(
                        fcmTokenRepository.findAll().stream()
                                .filter(t -> req.token().equals(t.getToken()))
                                .map(FcmToken::getId)
                                .findFirst().orElse(0L)
                ).orElse(null));

        if (existing != null) {
            // 소유 room이 다르면 재귀적으로 허용할지 정책 필요. 여기선 token은 디바이스 고유라 보고 room만 갱신.
            existing = existing.toBuilder().room(room).enabled(true).build();
            existing = fcmTokenRepository.save(existing);
            return toResponse(existing);
        }

        // 새로 생성
        FcmToken token = FcmToken.builder()
                .room(room)
                .token(req.token())
                .enabled(true)
                .build();
        FcmToken saved = fcmTokenRepository.save(token);
        return toResponse(saved);
    }

    @Transactional
    public Response rotate(RotateRequest req) {
        Room room = roomRepository.findById(req.roomId())
                .orElseThrow(() -> new IllegalArgumentException("Room not found: " + req.roomId()));

        // 1) oldToken 엔티티 찾기(활성/비활성 가리지 않음)
        FcmToken old = fcmTokenRepository.findByTokenAndEnabledTrue(req.oldToken())
                .orElseGet(() -> fcmTokenRepository.findAll().stream()
                        .filter(t -> req.oldToken().equals(t.getToken()))
                        .findFirst().orElse(null));
        if (old == null) throw new IllegalArgumentException("Old token not found: " + req.oldToken());

        // 2) newToken이 이미 존재한다면 그걸 활성화하고 old 비활성화
        var newExisting = fcmTokenRepository.findByTokenAndEnabledTrue(req.newToken())
                .orElseGet(() -> fcmTokenRepository.findAll().stream()
                        .filter(t -> req.newToken().equals(t.getToken()))
                        .findFirst().orElse(null));

        if (newExisting != null) {
            // 뉴 토큰 활성 & 룸 일치화
            if (!newExisting.isEnabled()) {
                newExisting = newExisting.toBuilder().enabled(true).build();
            }
            if (!newExisting.getRoom().getId().equals(room.getId())) {
                newExisting = newExisting.toBuilder().room(room).build();
            }
            newExisting = fcmTokenRepository.save(newExisting);

            // 올드 토큰 비활성
            if (old.isEnabled()) {
                old.disable();
                fcmTokenRepository.save(old);
            }
            return toResponse(newExisting);
        }

        // 3) 충돌 없으면 old 엔티티에 새 토큰 값으로 회전
        old = old.toBuilder().room(room).build(); // room 정합성 보장
        old.rotateTo(req.newToken());             // 내부 도메인 메서드로 token 교체 + enable=true
        FcmToken rotated = fcmTokenRepository.save(old);
        return toResponse(rotated);
    }

    @Transactional
    public void disable(DisableRequest req) {
        var tok = fcmTokenRepository.findByTokenAndEnabledTrue(req.token())
                .orElseThrow(() -> new IllegalArgumentException("Active token not found: " + req.token()));
        tok.disable();
        fcmTokenRepository.save(tok);
    }

    @Transactional(readOnly = true)
    public List<String> listEnabledTokens(Long roomId) {
        // 존재 확인은 선택. 필요하면 주석 해제
        // roomRepository.findById(roomId).orElseThrow(() -> new IllegalArgumentException("Room not found: " + roomId));
        return fcmTokenRepository.findTokensByRoomIdEnabledTrue(roomId);
    }

    private static Response toResponse(FcmToken t) {
        return new Response(t.getId(), t.getRoom().getId(), t.getToken(), t.isEnabled());
    }
}
