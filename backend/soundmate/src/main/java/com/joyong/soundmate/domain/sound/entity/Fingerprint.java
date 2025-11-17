package com.joyong.soundmate.domain.sound.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "fingerprints")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Fingerprint {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "stem_id", nullable = false)
    private SoundDataStem stem;

    @Column(name = "hash_value", nullable = false, columnDefinition = "TEXT")
    private String hashValue;

    @Column(name = "time_offset", nullable = false)
    private Double timeOffset;
}
