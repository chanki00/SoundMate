package com.joyong.soundmate.domain.room.entity;

import com.joyong.soundmate.domain.room.enums.TokenType;
import com.joyong.soundmate.domain.room.entity.Room;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
        name = "user_token",
        uniqueConstraints = @UniqueConstraint(columnNames = {"room_id","token_type","token"})
)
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

    @Column(name = "token", nullable = false, length = 2048)
    private String token;
}
