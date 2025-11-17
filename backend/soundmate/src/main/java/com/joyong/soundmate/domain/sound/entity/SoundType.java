package com.joyong.soundmate.domain.sound.entity;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Entity
@Table(name = "sound_type")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SoundType {

    private static final int CONFIDENCE_SCALE = 5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "sound_type_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sound_data_id", nullable = false)
    private SoundData soundData;

    @Enumerated(EnumType.STRING)
    @Column(name = "type")
    private SoundLabel label;

    @Column(name = "predicted_value")
    private Double confidence;

    @PrePersist
    @PreUpdate
    private void normalizeConfidence() {
        confidence = normalizeConfidence(confidence);
    }

    public static Double normalizeConfidence(Double value) {
        if (value == null) {
            return null;
        }
        return BigDecimal.valueOf(value)
                .setScale(CONFIDENCE_SCALE, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
