package com.joyong.soundmate.domain.alarm.entity;

import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Map;

import static lombok.AccessLevel.PRIVATE;
import static lombok.AccessLevel.PROTECTED;

// alarm/domain/Alarm.java
@Entity
@Table(name = "alarm")
@Getter
@NoArgsConstructor(access = PROTECTED)
@AllArgsConstructor(access = PRIVATE) @Builder(toBuilder = true)
public class Alarm {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private AlarmType type;

    /** 수신 대상 스코프:  ROOM */
    @Embedded
    private AlarmTarget target;

    /** 푸시 타이틀/본문/딥링크 등 */
    private String title;
    @Column(length = 1000) private String body;
    @Column(length = 1000) private String deepLink;
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "alarm_data", joinColumns = @JoinColumn(name = "alarm_id"))
    @MapKeyColumn(name = "k") @Column(name = "v")
    private Map<String, String> data;

    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private SendStatus status;

    @Column(nullable = false) private LocalDateTime createdAt;
    private LocalDateTime sentAt;
}
