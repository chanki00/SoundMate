package com.joyong.soundmate.domain.sound.entity;

import com.joyong.soundmate.domain.room.entity.Room;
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
    @Column(name = "sound_data_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Column(name = "start_time")
    private LocalDateTime startedAt;

    @Column(name = "avg_dB")
    private Long avgdB;

    @Column(name = "max_dB")
    private Long maxdB;

    @Column(name = "noisescale")
    private Integer noiseScale;

    // 현재는 GPU 서버 연동 전이라 null 허용
    @OneToMany(mappedBy = "soundData", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<SoundType> types = new ArrayList<>();

    @OneToMany(mappedBy = "soundData", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<SoundDataStem> stems = new ArrayList<>();

    @OneToMany(mappedBy = "soundData", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<SoundVictimMatch> victimMatches = new ArrayList<>();

    public void addType(SoundType type) {
        if (type != null) {
            type.setSoundData(this);
            this.types.add(type);
        }
    }

    public void addStem(SoundDataStem stem) {
        if (stem != null) {
            stem.setSoundData(this);
            this.stems.add(stem);
        }
    }

    public void addVictimMatch(SoundVictimMatch match) {
        if (match != null) {
            match.setSoundData(this);
            this.victimMatches.add(match);
        }
    }
}
