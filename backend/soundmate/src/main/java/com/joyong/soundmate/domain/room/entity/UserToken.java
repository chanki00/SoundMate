package com.joyong.soundmate.domain.room.entity;

import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.entity.Room;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Objects;

@Entity
@Table(name = "user_token")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class UserToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "device_token_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Enumerated(EnumType.STRING)
    @Column(name = "token_type", nullable = false, length = 20)
    private TokenType tokenType; // FIREBASE or JWT

    @Column(name = "token", length = 2048)
    private String deviceToken;

    @Column(name = "registration_token_hash", length = 128, unique = true)
    private String registrationTokenHash;

    @Column(name = "registration_code", length = 8, unique = true)
    // 사용자에게 노출되는 6~8자리 등록 코드 (만료 혹은 소비 후 null)
    private String registrationCode;

    @Column(name = "registration_expires_at")
    private LocalDateTime registrationExpiresAt;

    @Column(name = "registration_consumed_at")
    private LocalDateTime registrationConsumedAt;

    @CreatedDate
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public boolean isRegistrationConsumable(String rawToken, Clock clock) {
        if (tokenType != TokenType.JWT) {
            return false;
        }
        if (registrationTokenHash == null || registrationCode == null) {
            return false;
        }
        if (!Objects.equals(registrationTokenHash, hash(rawToken))) {
            return false;
        }
        if (registrationConsumedAt != null) {
            return false;
        }
        return registrationExpiresAt == null || registrationExpiresAt.isAfter(LocalDateTime.now(clock));
    }

    public boolean isRegistrationExpired(Clock clock) {
        if (registrationExpiresAt == null) {
            return false;
        }
        // 현재 시각이 만료시각을 지난 경우 true
        return registrationExpiresAt.isBefore(LocalDateTime.now(clock));
    }

    public void consumeRegistrationToken(String rawToken, String deviceToken, Clock clock) {
        if (tokenType != TokenType.JWT) {
            throw new IllegalStateException("Only JWT tokens can be consumed");
        }
        if (!isRegistrationConsumable(rawToken, clock)) {
            throw new IllegalStateException("Registration token already used or expired");
        }
        // 소비 시 실제 기기 토큰을 저장하고 FIREBASE 타입으로 전환한다.
        this.deviceToken = deviceToken;
        this.registrationConsumedAt = LocalDateTime.now(clock);
        this.registrationTokenHash = null;
        this.registrationCode = null;
        this.registrationExpiresAt = null;
        this.tokenType = TokenType.FIREBASE;
    }

    public static String hash(String value) {
        try {
            var md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash token", e);
        }
    }
}
