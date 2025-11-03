package com.joyong.soundmate.domain.report.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "report")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Report {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "report_id")
    private Long id;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Column(name = "status")       // ENUM → DB에선 VARCHAR 권장
    private String status;

    @Column(name = "avg_dB")
    private Integer weeklyAvgDb;

    @Column(name = "max_dB")
    private Integer weeklyMaxDb;

    @Column(name = "sting_cnt")
    private Integer stingCount;

    @Column(name = "stung_cnt")
    private Integer stungCount;

    @Column(name = "read")
    private Boolean read;
}
