// Controller
package com.joyong.soundmate.domain.room.controller;

import com.joyong.soundmate.domain.room.dto.request.RegisterTokenRequest;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.entity.TokenType;
import com.joyong.soundmate.domain.room.entity.UserToken;
import com.joyong.soundmate.domain.room.repository.UserTokenRepository;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/room")
@RequiredArgsConstructor
public class    UserTokenController {

    private final RoomRepository roomRepository;
    private final UserTokenRepository tokenRepository;

    @PostMapping("/user-token")
    @Transactional
    public void register(@RequestBody RegisterTokenRequest req) {
        Room room = roomRepository.findById(req.roomId())
                .orElseThrow(() -> new IllegalArgumentException("Room not found: " + req.roomId()));

        // JWT는 해시로 저장 권장 (예: SHA-256)
        String tokenToSave = req.tokenType() == TokenType.JWT
                ? sha256(req.token())
                : req.token();

        if (!tokenRepository.existsByRoom_IdAndTokenTypeAndToken(req.roomId(), req.tokenType(), tokenToSave)) {
            tokenRepository.save(UserToken.builder()
                    .room(room)
                    .tokenType(req.tokenType())
                    .token(tokenToSave)
                    .build());
        }
    }

    private static String sha256(String s) {
        try {
            var md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(s.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
