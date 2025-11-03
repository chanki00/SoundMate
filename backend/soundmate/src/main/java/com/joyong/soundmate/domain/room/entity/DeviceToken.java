package com.joyong.soundmate.domain.room.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "device_token",
        uniqueConstraints = @UniqueConstraint(columnNames = {"room_id","token"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class DeviceToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "device_token_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Column(name = "token", nullable = false)
    private String token;

}
