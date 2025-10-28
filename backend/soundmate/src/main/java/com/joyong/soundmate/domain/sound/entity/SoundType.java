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
    @Column(name = "음성 종류 아이디")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "음성 데이터 아이디", nullable = true) // GPU 서버 연동 전이라 null 허용
    private SoundData soundData;

    @Enumerated(EnumType.STRING)
    @Column(name = "음성 종류명")
    private SoundLabel label;

    @Column(name = "정확도")
    private Integer confidence;
}
