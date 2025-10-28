package com.joyong.soundmate.domain.sound.entity;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "sound_type")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SoundType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "sound_type_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sound_data_id", nullable = true) // GPU 서버 연동 전이라 null 허용
    private SoundData soundData;

    @Enumerated(EnumType.STRING)
    @Column(name = "type")
    private SoundLabel label;

    @Column(name = "predicted_value")
    private Integer confidence;
}
