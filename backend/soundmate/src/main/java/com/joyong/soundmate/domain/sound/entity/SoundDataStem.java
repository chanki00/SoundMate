package com.joyong.soundmate.domain.sound.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "sound_data_stems")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SoundDataStem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "stem_id")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sound_data_id", nullable = false)
    private SoundData soundData;

    @Column(name = "stem_type", length = 20, nullable = false)
    private String stemType;

    @OneToMany(mappedBy = "stem", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<Fingerprint> fingerprints = new ArrayList<>();

    public void addFingerprint(Fingerprint fingerprint) {
        if (fingerprint == null) {
            return;
        }
        fingerprint.setStem(this);
        this.fingerprints.add(fingerprint);
    }
}
