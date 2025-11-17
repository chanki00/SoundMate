package com.joyong.soundmate.domain.alarm.entity;

import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.room.entity.Room;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.Map;

import static lombok.AccessLevel.PRIVATE;
import static lombok.AccessLevel.PROTECTED;
@Entity
@Table(name = "alarm")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true) // ✅ 꼭 클래스 레벨에
public class Alarm {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long alarmId;

    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private AlarmType type;

    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private SendStatus status;

    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "sender_room_id", nullable = false)
    private Room sender;

    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "receiver_room_id", nullable = false)
    private Room receiver;

    @Column(length = 1000)
    private String body;

    @Builder.Default
    @Column(nullable = false)
    private boolean read = false;

    private LocalDateTime createdAt;
    private LocalDateTime sentAt;
    private LocalDateTime readAt;

    public void markRead() {
        this.read = true;
        this.readAt = LocalDateTime.now();
    }
    public void markReadyNow() {
        this.status = SendStatus.READY;
        this.createdAt = LocalDateTime.now();
    }
}
