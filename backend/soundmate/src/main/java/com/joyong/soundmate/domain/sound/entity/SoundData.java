package com.joyong.soundmate.domain.sound.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "sound_data")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SoundData {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "음성 데이터 아이디")
    private Long id;

    @Column(name = "세대 아이디", nullable = false)
    private Long householdId;

    @Column(name = "시작시간")
    private LocalDateTime startedAt;

    @Column(name = "끝시간")
    private LocalDateTime endedAt;

    @Column(name = "이벤트 평균 데시벨")
    private Integer avgDb;

    @Column(name = "이벤트  시작 데시벨")
    private Integer startDb;

    @Column(name = "이벤트 최고 데시벨")
    private Integer peakDb;

    // 현재는 GPU 서버 연동 전이라 null 허용
    @OneToMany(mappedBy = "soundData", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<SoundType> types = new ArrayList<>();

    public void addType(SoundType type) {
        if (type != null) {
            type.setSoundData(this);
            this.types.add(type);
        }
    }
}
