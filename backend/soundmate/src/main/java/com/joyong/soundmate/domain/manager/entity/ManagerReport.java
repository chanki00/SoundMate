package com.joyong.soundmate.domain.manager.entity;

import com.joyong.soundmate.domain.sting.entity.Sting;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "manager_report")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder(toBuilder = true)
public class ManagerReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "report_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "manager_id", nullable = false)
    private Manager manager;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "string_list_id", nullable = false, unique = true)
    private Sting sting;
}
