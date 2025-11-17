package com.joyong.soundmate.domain.fcm.entity;


import com.joyong.soundmate.domain.room.entity.Room;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
        name = "fcm_token",
        uniqueConstraints = @UniqueConstraint(columnNames = {"room_id", "token"})
)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class FcmToken {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "fcm_token_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Column(name = "token", nullable = false, length = 2048)
    private String token;

    @Column(name = "enabled", nullable = false)
    @Builder.Default
    private boolean enabled = true;

    public void rotateTo(String newToken) { this.token = newToken; this.enabled = true; }
    public void disable() { this.enabled = false; }
}
