package com.joyong.soundmate.domain.sound.entity;

import com.joyong.soundmate.domain.room.entity.Room;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "sound_victim_match")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SoundVictimMatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "sound_victim_match_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sound_data_id", nullable = false)
    private SoundData soundData;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "victim_room_id", nullable = false)
    private Room victimRoom;

    @Column(name = "victim_time", nullable = false)
    private LocalDateTime victimTime;

    @Column(name = "victim_avg_db")
    private Double victimAvgDb;

    @Column(name = "victim_max_db")
    private Double victimMaxDb;

    @Column(name = "stem_type")
    private String stemType;

    @Column(name = "matched_hashes")
    private Integer matchedHashes;

    @Column(name = "precision_value")
    private Double precision;

    @Column(name = "confidence_value")
    private Double confidence;

    @Column(name = "db_difference")
    private Double dbDifference;

    @Column(name = "time_diff_seconds")
    private Double timeDiffSeconds;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    private void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public void setSoundData(SoundData soundData) {
        this.soundData = soundData;
    }
}
