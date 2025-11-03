package com.joyong.soundmate.domain.room.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "room")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "room_id")
    private Long id;

    @Column(name = "room_number", length = 20)
    private String roomNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "apt_id", nullable = false)
    private Apt apartment;

    @Column(name = "apt_unit_label", length = 20)   // "202호" 같은 표시용
    private String label;

    @Column(name = "floor")
    private Integer floor;   // 2

    @Column(name = "stack")
    private Integer stack;   // 2 (= 02호 라인, 중간에 엘리베이터 같은 거 있어서 떨어져 있는거 방지용)
}
