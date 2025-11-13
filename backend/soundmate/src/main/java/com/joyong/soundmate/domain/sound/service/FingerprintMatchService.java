package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.room.entity.Room;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Fingerprint 매칭 알고리즘 (victim_search_logic.py 포팅).
 */
@Slf4j
@Service
public class FingerprintMatchService {

    private static final int MIN_MATCHED_HASHES = 10;
    private static final double MIN_PRECISION = 0.3;
    private static final double MAX_OFFSET_STD = 0.15;
    private static final double MIN_CONFIDENCE = 0.5;
    private static final double NOISE_THRESHOLD_DB = -40.0;

    @Getter
    public static class MatchResult {
        private final int matchedCount;
        private final int totalOffsets;
        private final double precision;
        private final double offsetMean;
        private final double offsetStd;
        private final boolean match;

        public MatchResult(int matchedCount, int totalOffsets, double precision,
                           double offsetMean, double offsetStd, boolean match) {
            this.matchedCount = matchedCount;
            this.totalOffsets = totalOffsets;
            this.precision = precision;
            this.offsetMean = offsetMean;
            this.offsetStd = offsetStd;
            this.match = match;
        }
    }

    public MatchResult matchFingerprints(Map<String, List<Double>> victimHashes,
                                         Map<String, List<Double>> aggressorHashes) {
        if (victimHashes.isEmpty() || aggressorHashes.isEmpty()) {
            return null;
        }

        Set<String> commonHashes = new HashSet<>(victimHashes.keySet());
        commonHashes.retainAll(aggressorHashes.keySet());
        if (commonHashes.isEmpty()) {
            log.debug("공통 해시 없음");
            return null;
        }

        List<Double> offsets = new ArrayList<>();
        for (String hash : commonHashes) {
            List<Double> victimTimes = safeList(victimHashes.get(hash));
            List<Double> aggressorTimes = safeList(aggressorHashes.get(hash));
            for (Double vTime : victimTimes) {
                for (Double aTime : aggressorTimes) {
                    offsets.add(vTime - aTime);
                }
            }
        }
        if (offsets.isEmpty()) {
            return null;
        }

        int bins = Math.max(20, (int) Math.sqrt(offsets.size()));
        double[] offsetArray = offsets.stream().mapToDouble(Double::doubleValue).toArray();
        double min = Arrays.stream(offsetArray).min().orElse(0.0);
        double max = Arrays.stream(offsetArray).max().orElse(0.0);
        double range = max - min;
        double binWidth = range == 0 ? 1.0 : range / bins;

        int[] histogram = new int[bins];
        for (double offset : offsetArray) {
            int binIndex = (int) Math.min((offset - min) / binWidth, bins - 1);
            histogram[binIndex]++;
        }

        int bestBin = 0;
        int maxCount = histogram[0];
        for (int i = 1; i < bins; i++) {
            if (histogram[i] > maxCount) {
                maxCount = histogram[i];
                bestBin = i;
            }
        }

        double offsetLo = min + bestBin * binWidth;
        double offsetHi = offsetLo + binWidth;
        List<Double> chosen = offsets.stream()
                .filter(o -> o >= offsetLo && o < offsetHi)
                .collect(Collectors.toList());
        if (chosen.isEmpty()) {
            return null;
        }

        int matchedCount = chosen.size();
        int totalOffsets = offsets.size();
        double offsetMean = chosen.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        double offsetStd = calculateStandardDeviation(chosen, offsetMean);
        double precision = (double) matchedCount / Math.max(totalOffsets, 1);

        boolean isMatch = matchedCount >= MIN_MATCHED_HASHES
                && precision >= MIN_PRECISION
                && offsetStd <= MAX_OFFSET_STD;

        log.debug("매칭 결과: matched={}, total={}, precision={}, std={}, isMatch={}",
                matchedCount, totalOffsets, String.format("%.2f", precision),
                String.format("%.3f", offsetStd), isMatch);

        return new MatchResult(matchedCount, totalOffsets, precision, offsetMean, offsetStd, isMatch);
    }

    public double calculateConfidence(int matchedCount, double precision,
                                      double distance, double dbDifference) {
        double dbFactor;
        if (dbDifference < -5.0) {
            dbFactor = 0.1;
        } else if (dbDifference < -3.0) {
            dbFactor = 0.3;
        } else if (dbDifference < 0) {
            dbFactor = 0.5;
        } else {
            dbFactor = 1.0;
        }

        double confidence = Math.min(1.0,
                ((double) matchedCount / MIN_MATCHED_HASHES) *
                        (precision / MIN_PRECISION) *
                        (1 - distance) *
                        dbFactor *
                        0.33
        );

        log.debug("신뢰도 계산: matched={}, precision={}, distance={}, dbDiff={}, factor={} → {}%",
                matchedCount,
                String.format("%.2f", precision),
                String.format("%.2f", distance),
                String.format("%+.1f", dbDifference),
                String.format("%.1f", dbFactor),
                String.format("%.1f", confidence * 100));

        return confidence;
    }

    public double calculateDistance(Room victimRoom, Room aggressorRoom) {
        if (victimRoom == null || aggressorRoom == null) {
            return 1.0;
        }

        Long victimAptId = victimRoom.getApartment() != null ? victimRoom.getApartment().getId() : null;
        Long aggressorAptId = aggressorRoom.getApartment() != null ? aggressorRoom.getApartment().getId() : null;
        if (!Objects.equals(victimAptId, aggressorAptId)) {
            return 1.0;
        }

        Long victimFloor = victimRoom.getFloor();
        Long aggressorFloor = aggressorRoom.getFloor();
        if (victimFloor == null || aggressorFloor == null) {
            return 0.8;
        }

        int floorDiff = (int) Math.abs(victimFloor - aggressorFloor);
        if (floorDiff == 0) {
            return 0.3;
        } else if (floorDiff == 1) {
            return 0.1;
        } else if (floorDiff == 2) {
            return 0.4;
        }
        return 1.0;
    }

    public boolean checkNoiseThreshold(double avgDb) {
        return avgDb >= NOISE_THRESHOLD_DB;
    }

    public int getMinMatchedHashes() {
        return MIN_MATCHED_HASHES;
    }

    public double getMinPrecision() {
        return MIN_PRECISION;
    }

    public double getMaxOffsetStd() {
        return MAX_OFFSET_STD;
    }

    public double getMinConfidence() {
        return MIN_CONFIDENCE;
    }

    private double calculateStandardDeviation(List<Double> values, double mean) {
        if (values.isEmpty()) {
            return 0.0;
        }
        double variance = values.stream()
                .mapToDouble(v -> Math.pow(v - mean, 2))
                .average()
                .orElse(0.0);
        return Math.sqrt(variance);
    }

    private List<Double> safeList(List<Double> values) {
        return values == null ? Collections.emptyList() : values;
    }
}
