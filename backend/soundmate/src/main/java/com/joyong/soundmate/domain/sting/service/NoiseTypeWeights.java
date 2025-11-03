package com.joyong.soundmate.domain.sting.service;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;

import java.util.Map;

final class NoiseTypeWeights {
    private NoiseTypeWeights() {}

    // 곱셈 가중치 (1.0 = 기준, ↑ 클수록 체감↑)
    static final Map<SoundLabel, Double> TYPE_WEIGHT = Map.ofEntries(
            Map.entry(SoundLabel.ADULT_FOOTSTEP,   1.30),
            Map.entry(SoundLabel.CHILD_FOOTSTEP,   1.25),
            Map.entry(SoundLabel.HAMMER,           1.25),
            Map.entry(SoundLabel.FURNITURE_DRAG,   1.30),
            Map.entry(SoundLabel.DOOR_CLOSE,       1.15),
            Map.entry(SoundLabel.TREADMILL_RUN,    1.35),
            Map.entry(SoundLabel.GOLF_PUTT,        1.15),

            Map.entry(SoundLabel.TOILET_FLUSH,     1.10),
            Map.entry(SoundLabel.SHOWER,           1.05),
            Map.entry(SoundLabel.WASHER_DRUM,      1.30),
            Map.entry(SoundLabel.WASHER_IMPELLER,  1.25),
            Map.entry(SoundLabel.VACUUM,           1.05),
            Map.entry(SoundLabel.DISHWASHER,       1.05),

            Map.entry(SoundLabel.VIOLIN,           0.90),
            Map.entry(SoundLabel.PIANO,            0.95),

            Map.entry(SoundLabel.DOG_BARK,         0.90),
            Map.entry(SoundLabel.CAT_MEOW,         0.85)
    );

    static double weightOf(SoundLabel label) {
        if (label == null) return 1.0;
        return TYPE_WEIGHT.getOrDefault(label, 1.0);
    }
}
