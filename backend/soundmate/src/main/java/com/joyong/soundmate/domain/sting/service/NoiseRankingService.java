package com.joyong.soundmate.domain.sting.service;

import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundType;
import com.joyong.soundmate.domain.sound.entity.SoundVictimMatch;
import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sound.repository.SoundVictimMatchRepository;
import com.joyong.soundmate.domain.sting.dto.response.NoiseSourceCard;
import com.joyong.soundmate.domain.sting.dto.response.NoiseChip;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class NoiseRankingService {

    private static final Logger log = LoggerFactory.getLogger(NoiseRankingService.class);

    private final SoundDataRepository soundDataRepository;
    private final RoomRepository roomRepository;
    private final SoundVictimMatchRepository soundVictimMatchRepository;

    /**
     * 우리집(myRoomId)을 기준으로 최근 windowMinutes 내의 이웃 소음들을
     * 곱셈형 가중치로 점수화/정렬한 카드 리스트를 반환.
     */
    public List<NoiseSourceCard> rankByTodayTimeBand(Long myRoomId, String fromStr, String toStr, int topN) {
        Room me = roomRepository.findById(myRoomId)
                .orElseThrow(() -> new IllegalArgumentException("Room not found: " + myRoomId));

        LocalTime from = LocalTime.parse(fromStr);
        LocalTime to   = LocalTime.parse(toStr).plusMinutes(5);
        LocalDate today = LocalDate.now();

        LocalDateTime startOfDay = today.atStartOfDay();
        LocalDateTime endOfDay   = today.plusDays(1).atStartOfDay();

        List<Ranked> prioritized = prioritizeVictimMatches(myRoomId, from, to, startOfDay, endOfDay, topN);
        Set<Long> prioritizedRoomIds = prioritized.stream()
                .map(Ranked::roomId)
                .collect(Collectors.toCollection(HashSet::new));

        List<SoundData> raws = soundDataRepository.findNeighborSounds(myRoomId, startOfDay, endOfDay);

        Map<Long, Ranked> bestByRoom = new HashMap<>();

        for (SoundData sd : raws) {
            if (!isInTodayTimeBand(sd.getStartedAt(), from, to)) continue;

            Long srcId = sd.getRoom() != null ? sd.getRoom().getId() : null;
            if (srcId == null) continue;

            Room src = roomRepository.findById(srcId)
                    .orElseThrow(() -> new IllegalArgumentException("Room not found: " + srcId));

            long srcFloor = Optional.ofNullable(src.getFloor()).orElse(0L);
            long meFloor = Optional.ofNullable(me.getFloor()).orElse(0L);
            long srcStack = Optional.ofNullable(src.getStack()).orElse(0L);
            long meStack = Optional.ofNullable(me.getStack()).orElse(0L);

            int dFloor = Math.toIntExact(srcFloor - meFloor);
            int dStack = Math.toIntExact(srcStack - meStack);

            double baseDb = Optional.ofNullable(sd.getMaxdB())
                    .map(Long::doubleValue)
                    .orElseGet(() -> Optional.ofNullable(sd.getAvgdB())
                            .map(Long::doubleValue)
                            .orElse(0.0));

            LocalTime t = Optional.ofNullable(sd.getStartedAt())
                    .map(LocalDateTime::toLocalTime)
                    .orElse(LocalTime.now());

            double wDistance = NoiseWeights.distanceWeight(dFloor, dStack);
            double wTime     = NoiseWeights.timeWeight(t);
            double wType     = typeWeightFrom(sd.getTypes());

            double score = baseDb * wDistance * wTime * wType;
            log.info("Candidate roomId={} baseDb={} distanceW={} timeW={} typeW={} => score={}",
                    srcId, baseDb, wDistance, wTime, wType, score);

            List<NoiseChip> chips = chipsFrom(sd.getTypes());

            long avgDb = Optional.ofNullable(sd.getAvgdB())
                    .orElse(Math.round(baseDb));
            long maxDb = Optional.ofNullable(sd.getMaxdB())
                    .orElse(Math.round(baseDb));

            Ranked r = new Ranked(
                    srcId,
                    avgDb,
                    maxDb,
                    baseDb,
                    wDistance,
                    wTime,
                    wType,
                    chips,
                    "거리 및 데시벨 기준 정렬",
                    score
            );

            bestByRoom.merge(srcId, r, (a, b) -> a.score >= b.score ? a : b);
        }

        int remainingSlots = Math.max(0, topN - prioritized.size());

        List<Ranked> ranked = bestByRoom.values().stream()
                .filter(r -> !prioritizedRoomIds.contains(r.roomId))
                .sorted(Comparator.comparingDouble((Ranked r) -> r.score).reversed())
                .limit(remainingSlots)
                .toList();

        AtomicInteger rank = new AtomicInteger(1);
        List<NoiseSourceCard> cards = new ArrayList<>();

        for (Ranked r : prioritized) {
            int currentRank = rank.getAndIncrement();
            log.info("Rank {} -> roomId={} avgDb={} maxDb={} score={} (victim match)",
                    currentRank, r.roomId, r.avgDb, r.maxDb, r.score);
            cards.add(new NoiseSourceCard(
                    currentRank,
                    r.roomId,
                    r.avgDb,
                    r.maxDb,
                    r.chips,
                    r.note,
                    r.score
            ));
        }

        for (Ranked r : ranked) {
            int currentRank = rank.getAndIncrement();
            log.info("Rank {} -> roomId={} avgDb={} maxDb={} baseDb={} weights(distance={}, time={}, type={}) score={}",
                    currentRank, r.roomId, r.avgDb, r.maxDb, r.baseDb, r.distanceWeight, r.timeWeight, r.typeWeight, r.score);
            cards.add(new NoiseSourceCard(
                    currentRank,
                    r.roomId,
                    r.avgDb,
                    r.maxDb,
                    r.chips,
                    r.note,
                    r.score
            ));
        }
        return cards;
    }

    private List<Ranked> prioritizeVictimMatches(Long victimRoomId,
                                                 LocalTime from,
                                                 LocalTime to,
                                                 LocalDateTime startOfDay,
                                                 LocalDateTime endOfDay,
                                                 int topN) {
        if (victimRoomId == null) {
            return List.of();
        }
        List<SoundVictimMatch> matches = soundVictimMatchRepository.findDetailedMatches(
                victimRoomId,
                startOfDay,
                endOfDay
        );

        Comparator<SoundVictimMatch> comparator = Comparator
                .comparing((SoundVictimMatch m) -> Optional.ofNullable(m.getConfidence()).orElse(0.0), Comparator.reverseOrder())
                .thenComparing(m -> Optional.ofNullable(m.getMatchedHashes()).orElse(0), Comparator.reverseOrder())
                .thenComparing(m -> Optional.ofNullable(m.getVictimTime()).orElse(LocalDateTime.MIN), Comparator.reverseOrder());

        Map<Long, Ranked> bestByRoom = new LinkedHashMap<>();
        matches.stream()
                .filter(match -> isInTodayTimeBand(match.getVictimTime(), from, to))
                .sorted(comparator)
                .forEach(match -> {
                    SoundData soundData = match.getSoundData();
                    Long aggressorRoomId = Optional.ofNullable(match.getSoundData())
                            .map(SoundData::getRoom)
                            .map(Room::getId)
                            .orElse(null);
                    if (soundData == null || aggressorRoomId == null || bestByRoom.containsKey(aggressorRoomId)) {
                        return;
                    }

                    long avgDb = Optional.ofNullable(soundData.getAvgdB()).orElse(0L);
                    long maxDb = Optional.ofNullable(soundData.getMaxdB()).orElse(avgDb);
                    double confidence = Optional.ofNullable(match.getConfidence()).orElse(0.0);
                    double score = confidence > 0 ? confidence * 100.0
                            : Optional.ofNullable(match.getMatchedHashes()).map(Integer::doubleValue).orElse(0.0);

                    List<NoiseChip> chips = chipsFrom(soundData.getTypes());
                    bestByRoom.put(aggressorRoomId, new Ranked(
                            aggressorRoomId,
                            avgDb,
                            maxDb,
                            maxDb,
                            1.0,
                            1.0,
                            1.0,
                            chips,
                            "피해자-가해자 해시 매칭 결과",
                            score
                    ));
                });
        return bestByRoom.values().stream()
                .limit(topN)
                .toList();
    }


    private static boolean isInTodayTimeBand(LocalDateTime s, LocalTime from, LocalTime to) {
        if (s == null) return false;
        LocalTime startT = s.toLocalTime();
        boolean crossesMidnight = to.isBefore(from);

        if (crossesMidnight) {
            return !startT.isBefore(from) || !startT.isAfter(to);
        } else {
            return !startT.isBefore(from) && !startT.isAfter(to);
        }
    }

    private double typeWeightFrom(List<SoundType> types) {
        if (types == null || types.isEmpty()) return 1.0;
        // 신뢰도 가장 높은 1개만 사용 (원하면 가중 평균으로 바꿀 수 있음)
        SoundType best = types.stream()
                .max(Comparator.comparingDouble(st -> Optional.ofNullable(st.getConfidence()).orElse(0.0)))
                .orElse(null);
        SoundLabel label = best == null ? null : best.getLabel();
        return NoiseTypeWeights.weightOf(label);
    }


    private List<NoiseChip> chipsFrom(List<SoundType> types) {
        if (types == null || types.isEmpty()) return List.of();
        // confidence 합을 100%로 정규화, 상위 2개 (프론트 칩 최대 2개 표기)
        List<SoundType> sorted = types.stream()
                .sorted(Comparator.comparingDouble(
                        (SoundType st) -> Optional.ofNullable(st.getConfidence()).orElse(0.0)).reversed())
                .limit(2)
                .toList();

        double sum = sorted.stream()
                .mapToDouble(st -> Optional.ofNullable(st.getConfidence()).orElse(0.0))
                .sum();
        if (sum == 0) {
            // confidence 없으면 100%를 균등 배분
            int each = (int)Math.floor(100.0 / Math.max(1, sorted.size()));
            return sorted.stream()
                    .map(st -> new NoiseChip(korLabel(st.getLabel()), each))
                    .toList();
        }
        return sorted.stream()
                .map(st -> {
                    double conf = Optional.ofNullable(st.getConfidence()).orElse(0.0);
                    int p = (int)Math.round((conf * 100.0) / sum);
                    return new NoiseChip(korLabel(st.getLabel()), Math.min(p, 100));
                })
                .toList();
    }

    // 한국어 라벨(프론트 칩 텍스트)
    private String korLabel(SoundLabel label) {
        if (label == null) return "미분류";
        return switch (label) {
            case ADULT_FOOTSTEP -> "어른 발소리";
            case CHILD_FOOTSTEP -> "아이 발소리";
            case HAMMER -> "망치 소리";
            case FURNITURE_DRAG -> "가구 이동";
            case DOOR_CLOSE -> "문 여닫음";
            case TREADMILL_RUN -> "런닝머신";
            case GOLF_PUTT -> "골프 퍼팅";
            case TOILET_FLUSH -> "물 내림";
            case SHOWER -> "샤워 물소리";
            case WASHER_DRUM -> "드럼 세탁기";
            case WASHER_IMPELLER -> "통돌이 세탁기";
            case VACUUM -> "진공청소기";
            case DISHWASHER -> "식기세척기";
            case VIOLIN -> "바이올린";
            case PIANO -> "피아노";
            case DOG_BARK -> "강아지";
            case CAT_MEOW -> "고양이";
            default -> label.name();
        };
    }

    private record Ranked(Long roomId, long avgDb, long maxDb,
                          double baseDb, double distanceWeight, double timeWeight, double typeWeight,
                          List<NoiseChip> chips, String note, double score) {}
}
