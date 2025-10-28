package com.joyong.soundmate.domain.sting.entity;

import com.joyong.soundmate.domain.sting.enums.StingStatus;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "sting_list")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class Sting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "string_list_id")
    private Long id;

    // 찔림을 당한 세대(우리집 기준으로 소음이 크게 들린 대상)
    @Column(name = "room_id", nullable = false)
    private Long victimRoomId;

    // 찌른 세대(우리집)
    @Column(name = "sting_room_id", nullable = false)
    private Long stingerRoomId;

    @Column(name = "avg_dB")
    private Integer avgDb;

    @Column(name = "max_dB")
    private Integer maxDb;

    @Column(name = "noise_type")
    private String noiseType; // GPU 연동 전 임시 문자열

    @Column(name = "time", nullable = false)
    private LocalDateTime createdAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private StingStatus status;
}
