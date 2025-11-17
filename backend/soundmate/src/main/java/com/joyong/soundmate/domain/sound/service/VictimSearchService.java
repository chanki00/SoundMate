package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.dto.request.VictimSearchRequest;
import com.joyong.soundmate.domain.sound.dto.response.VictimSearchResponse;
import com.joyong.soundmate.domain.sound.entity.Fingerprint;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundDataStem;
import com.joyong.soundmate.domain.sound.entity.SoundVictimMatch;
import com.joyong.soundmate.domain.sound.repository.FingerprintRepository;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sound.repository.SoundVictimMatchRepository;
import org.springframework.transaction.annotation.Transactional;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class VictimSearchService {

    private static final int TIME_WINDOW_MINUTES = 5;
    private static final int MAX_FLOOR_DIFF = 2;

    private final FingerprintMatchService matchService;
    private final RoomRepository roomRepository;
    private final SoundDataRepository soundDataRepository;
    private final FingerprintRepository fingerprintRepository;
    private final SoundVictimMatchRepository soundVictimMatchRepository;

    @Transactional
    public VictimSearchResponse searchAggressor(VictimSearchRequest request) {
        log.info("========================================");
        log.info("피해자 소음 신고 처리 시작");
        log.info("========================================");
        log.info("피해자 Room ID: {}", request.victimRoomId());
        log.info("신고 시간: {}", request.victimTime());

        Room victimRoom = roomRepository.findById(request.victimRoomId()).orElse(null);
        if (victimRoom == null) {
            log.warn("피해자 세대를 찾을 수 없습니다. roomId={}", request.victimRoomId());
            return VictimSearchResponse.builder()
                    .success(false)
                    .aggressorFound(false)
                    .message("세대가 존재하지 않습니다.")
                    .matches(Collections.emptyList())
                    .totalCandidates(0)
                    .build();
        }

        LocalDateTime victimTime = request.victimTime();
        double victimDb = Optional.ofNullable(request.avgDb()).orElse(0.0);
        double victimMaxDb = Optional.ofNullable(request.maxDb()).orElse(0.0);
        log.info("[Step 1] 피해자 정보 확인 | 평균 dB={} dBFS | 최대 dB={} dBFS",
                String.format("%.1f", victimDb),
                String.format("%.1f", victimMaxDb));

        Long aptId = victimRoom.getApartment() != null ? victimRoom.getApartment().getId() : null;
        if (aptId == null) {
            log.warn("피해자 세대에 아파트 정보가 없어 가해자 탐색을 종료합니다.");
            return VictimSearchResponse.builder()
                    .success(true)
                    .aggressorFound(false)
                    .message("피해자 세대의 아파트 정보가 없어 가해자를 탐색할 수 없습니다.")
                    .matches(Collections.emptyList())
                    .totalCandidates(0)
                    .build();
        }

        LocalDateTime timeStart = victimTime.minusMinutes(TIME_WINDOW_MINUTES);
        LocalDateTime timeEnd = victimTime.plusMinutes(TIME_WINDOW_MINUTES);

        log.info("[Step 2] 후보 검색 (시간 ±{}분, 동일 아파트, ±{}층)", TIME_WINDOW_MINUTES, MAX_FLOOR_DIFF);
        boolean excludeZeroFloor = victimRoom.getFloor() != null && victimRoom.getFloor() <= 1;

        List<SoundData> candidates = soundDataRepository.findNearbyCandidates(
                timeStart,
                timeEnd,
                victimRoom.getId(),
                aptId,
                victimRoom.getFloor(),
                MAX_FLOOR_DIFF
        );
        if (excludeZeroFloor) {
            candidates = candidates.stream()
                    .filter(sd -> {
                        Room room = sd.getRoom();
                        Long floor = room != null ? room.getFloor() : null;
                        return floor == null || floor > 0;
                    })
                    .collect(Collectors.toList());
            log.info(" - 0층 및 지하층 후보 제외 적용");
        }
        log.info(" - 필터링 결과: {}건", candidates.size());

        List<CandidateInfo> nearbyCandidates = candidates.stream()
                .map(sd -> new CandidateInfo(sd, matchService.calculateDistance(victimRoom, sd.getRoom())))
                .collect(Collectors.toList());

        if (nearbyCandidates.isEmpty()) {
            log.info("주변 후보가 없어 탐색 종료");
            return VictimSearchResponse.builder()
                    .success(true)
                    .aggressorFound(false)
                    .message("주변에서 소음 이벤트를 찾지 못했습니다.")
                    .matches(Collections.emptyList())
                    .totalCandidates(0)
                    .build();
        }

        log.info("[Step 3] 후보 리스트");
        for (CandidateInfo candidate : nearbyCandidates) {
            SoundData soundData = candidate.soundData;
            Room room = soundData.getRoom();
            long diff = Duration.between(soundData.getStartedAt(), victimTime).getSeconds();
            log.info(" - Room {} | 시간차 {}초 | 거리 {}", label(room), diff, String.format("%.2f", candidate.distance));
        }

        List<VictimSearchResponse.AggressorMatch> allMatches = new ArrayList<>();
        allMatches.addAll(matchStem(
                request.fingerprints().harmonicHashes(),
                nearbyCandidates,
                "harmonic",
                victimDb,
                victimTime
        ));
        allMatches.addAll(matchStem(
                request.fingerprints().percussiveHashes(),
                nearbyCandidates,
                "percussive",
                victimDb,
                victimTime
        ));

        log.info("[Step 4] 결과 통합");
        Map<Long, VictimSearchResponse.AggressorMatch> bestByRoom = new HashMap<>();
        for (VictimSearchResponse.AggressorMatch match : allMatches) {
            Long roomId = match.getRoomId();
            if (roomId == null) {
                continue;
            }
            if (!bestByRoom.containsKey(roomId)
                    || match.getConfidence() > bestByRoom.get(roomId).getConfidence()) {
                bestByRoom.put(roomId, match);
            }
        }

        List<VictimSearchResponse.AggressorMatch> finalMatches = bestByRoom.values().stream()
                .sorted(Comparator.comparingDouble(VictimSearchResponse.AggressorMatch::getConfidence).reversed())
                .toList();

        log.info("최종 매칭: {}명", finalMatches.size());

        persistVictimMatches(finalMatches, nearbyCandidates, victimRoom, request);

        return VictimSearchResponse.builder()
                .success(true)
                .aggressorFound(!finalMatches.isEmpty())
                .matches(finalMatches)
                .totalCandidates(nearbyCandidates.size())
                .message(finalMatches.isEmpty()
                        ? "가해자를 찾지 못했습니다."
                        : finalMatches.size() + "명의 가해자 후보를 찾았습니다.")
                .build();
    }

    private List<VictimSearchResponse.AggressorMatch> matchStem(
            Map<String, List<Double>> victimHashes,
            List<CandidateInfo> candidates,
            String stemType,
            double victimDb,
            LocalDateTime victimTime
    ) {
        if (victimHashes.isEmpty()) {
            return Collections.emptyList();
        }

        List<VictimSearchResponse.AggressorMatch> matches = new ArrayList<>();
        log.info("  [{}] 피해자 해시 {}개", stemType.toUpperCase(), victimHashes.size());

        for (CandidateInfo candidate : candidates) {
            SoundData soundData = candidate.soundData;
            Optional<SoundDataStem> stemOpt = soundData.getStems().stream()
                    .filter(stem -> stemType.equalsIgnoreCase(stem.getStemType()))
                    .findFirst();
            if (stemOpt.isEmpty()) {
                continue;
            }
            SoundDataStem stem = stemOpt.get();

            Map<String, List<Double>> aggressorHashes = fingerprintRepository.findByStem_Id(stem.getId())
                    .stream()
                    .collect(Collectors.groupingBy(
                            Fingerprint::getHashValue,
                            Collectors.mapping(Fingerprint::getTimeOffset, Collectors.toList())
                    ));
            if (aggressorHashes.isEmpty()) {
                continue;
            }

            FingerprintMatchService.MatchResult matchResult =
                    matchService.matchFingerprints(victimHashes, aggressorHashes);
            if (matchResult == null || !matchResult.isMatch()) {
                continue;
            }

            double avgDb = Optional.ofNullable(soundData.getAvgdB()).map(Long::doubleValue).orElse(0.0);
            double dbDiff = avgDb - victimDb;
            double confidence = matchService.calculateConfidence(
                    matchResult.getMatchedCount(),
                    matchResult.getPrecision(),
                    candidate.distance,
                    dbDiff
            );
            if (confidence < matchService.getMinConfidence()) {
                log.info("    후보 {} 신뢰도 부족: {}%", label(soundData.getRoom()), String.format("%.1f", confidence * 100));
                continue;
            }

            Room aggressorRoom = soundData.getRoom();
            long timeDiffSeconds = Duration.between(soundData.getStartedAt(), victimTime).getSeconds();
            VictimSearchResponse.AggressorMatch match = VictimSearchResponse.AggressorMatch.builder()
                    .soundDataId(soundData.getId())
                    .roomId(aggressorRoom != null ? aggressorRoom.getId() : null)
                    .roomLabel(label(aggressorRoom))
                    .startTime(soundData.getStartedAt())
                    .timeDiffSeconds((double) timeDiffSeconds)
                    .distance(candidate.distance)
                    .matchedHashes(matchResult.getMatchedCount())
                    .precision(matchResult.getPrecision())
                    .confidence(confidence)
                    .dbDifference(dbDiff)
                    .isMatch(true)
                    .stemType(stemType)
                    .build();

            matches.add(match);

            log.info("    ✅ 매칭 발견 - Room {} | 시간차 {}초 | 거리 {} | 매칭 {}개({}%) | dB차 {} | 신뢰도 {}%",
                    label(aggressorRoom),
                    timeDiffSeconds,
                    String.format("%.2f", candidate.distance),
                    matchResult.getMatchedCount(),
                    String.format("%.1f", matchResult.getPrecision() * 100),
                    String.format("%+.1f", dbDiff),
                    String.format("%.1f", confidence * 100));
        }

        return matches;
    }

    private String label(Room room) {
        if (room == null) {
            return "Unknown";
        }
        if (room.getLabel() != null) {
            return room.getLabel();
        }
        if (room.getRoomNumber() != null) {
            return room.getRoomNumber();
        }
        return "Room-" + room.getId();
    }

    private static class CandidateInfo {
        private final SoundData soundData;
        private final double distance;

        private CandidateInfo(SoundData soundData, double distance) {
            this.soundData = soundData;
            this.distance = distance;
        }
    }

    private void persistVictimMatches(List<VictimSearchResponse.AggressorMatch> matches,
                                      List<CandidateInfo> nearbyCandidates,
                                      Room victimRoom,
                                      VictimSearchRequest request) {
        if (matches.isEmpty() || victimRoom == null) {
            return;
        }

        Map<Long, SoundData> soundDataMap = nearbyCandidates.stream()
                .map(candidate -> candidate.soundData)
                .filter(sd -> sd != null && sd.getId() != null)
                .collect(Collectors.toMap(
                        SoundData::getId,
                        sd -> sd,
                        (existing, ignored) -> existing
                ));

        List<SoundVictimMatch> entities = new ArrayList<>();
        for (VictimSearchResponse.AggressorMatch match : matches) {
            SoundVictimMatch entity = buildVictimMatch(match, soundDataMap, victimRoom, request);
            if (entity != null) {
                entities.add(entity);
            }
        }

        if (entities.isEmpty()) {
            return;
        }

        soundVictimMatchRepository.saveAll(entities);
        log.info("피해자 매칭 {}건을 저장했습니다.", entities.size());
    }

    private SoundVictimMatch buildVictimMatch(
            VictimSearchResponse.AggressorMatch match,
            Map<Long, SoundData> soundDataMap,
            Room victimRoom,
            VictimSearchRequest request
    ) {
        Long soundDataId = match.getSoundDataId();
        if (soundDataId == null || victimRoom.getId() == null) {
            return null;
        }

        boolean exists = soundVictimMatchRepository
                .existsBySoundData_IdAndVictimRoom_IdAndVictimTimeAndStemType(
                        soundDataId,
                        victimRoom.getId(),
                        request.victimTime(),
                        match.getStemType()
                );
        if (exists) {
            return null;
        }

        SoundData soundData = soundDataMap.get(soundDataId);
        if (soundData == null) {
            soundData = soundDataRepository.findById(soundDataId).orElse(null);
        }
        if (soundData == null) {
            return null;
        }

        SoundVictimMatch entity = SoundVictimMatch.builder()
                .victimRoom(victimRoom)
                .victimTime(request.victimTime())
                .victimAvgDb(request.avgDb())
                .victimMaxDb(request.maxDb())
                .stemType(match.getStemType())
                .matchedHashes(match.getMatchedHashes())
                .precision(match.getPrecision())
                .confidence(match.getConfidence())
                .dbDifference(match.getDbDifference())
                .timeDiffSeconds(match.getTimeDiffSeconds())
                .build();

        soundData.addVictimMatch(entity);
        return entity;
    }
}
