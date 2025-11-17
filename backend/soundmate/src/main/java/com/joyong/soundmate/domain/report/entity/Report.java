package com.joyong.soundmate.domain.report.entity;

import com.joyong.soundmate.domain.report.enums.ReportStatus;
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

    @Enumerated(EnumType.STRING)
    @Column(name = "status")
    private ReportStatus status;

    @Column(name = "avg_dB")
    private Long weeklyAvgDb;

    @Column(name = "max_dB")
    private Long weeklyMaxDb;

    @Column(name = "sting_cnt")
    private Long stingCount;

    @Column(name = "stung_cnt")
    private Long stungCount;

    @Column(name = "read")
    private Boolean read;
}
