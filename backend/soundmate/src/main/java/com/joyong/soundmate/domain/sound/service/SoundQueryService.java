package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.dto.response.NoiseEventResponse;
import com.joyong.soundmate.domain.sound.dto.response.NoiseEventTypeResponse;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundType;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SoundQueryService {

    private final SoundDataRepository soundDataRepository;
    private final RoomRepository roomRepository;

    public List<NoiseEventResponse> getMyNoiseEvents(Long roomId, LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "start and end parameters are required");
        }
        if (end.isBefore(start)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "end must not be earlier than start");
        }
        if (!roomRepository.existsById(roomId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found: " + roomId);
        }

        List<SoundData> events = soundDataRepository.findMyNoiseEvents(roomId, start, end);
        List<SoundData> representatives = mergeEventsWithinThreeMinutes(events);
        return representatives.stream()
                .sorted(Comparator.comparing(SoundData::getStartedAt, Comparator.nullsLast(Comparator.naturalOrder())).reversed())
                .map(this::toResponse)
                .toList();
    }

    private List<SoundData> mergeEventsWithinThreeMinutes(List<SoundData> events) {
        if (events == null || events.isEmpty()) {
            return List.of();
        }

        List<SoundData> sorted = events.stream()
                .sorted(Comparator.comparing(SoundData::getStartedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();

        List<SoundData> result = new ArrayList<>();
        SoundData currentRepresentative = null;
        LocalDateTime windowStart = null;

        for (SoundData event : sorted) {
            LocalDateTime startedAt = event.getStartedAt();
            if (startedAt == null) {
                continue;
            }

            if (windowStart == null) {
                windowStart = startedAt;
                currentRepresentative = event;
                continue;
            }

            if (startedAt.isAfter(windowStart.plusMinutes(3))) {
                result.add(currentRepresentative);
                windowStart = startedAt;
                currentRepresentative = event;
                continue;
            }

            currentRepresentative = selectLouderEvent(currentRepresentative, event);
        }

        if (currentRepresentative != null) {
            result.add(currentRepresentative);
        }

        return result;
    }

    private SoundData selectLouderEvent(SoundData current, SoundData candidate) {
        Long currentMax = current.getMaxdB();
        Long candidateMax = candidate.getMaxdB();

        if (candidateMax == null && currentMax == null) {
            return current.getStartedAt().isBefore(candidate.getStartedAt()) ? current : candidate;
        }
        if (candidateMax == null) {
            return current;
        }
        if (currentMax == null) {
            return candidate;
        }

        int comparison = candidateMax.compareTo(currentMax);
        if (comparison > 0) {
            return candidate;
        }
        if (comparison < 0) {
            return current;
        }
        return current.getStartedAt().isBefore(candidate.getStartedAt()) ? current : candidate;
    }

    private NoiseEventResponse toResponse(SoundData soundData) {
        List<SoundType> rawTypes = soundData.getTypes();
        List<NoiseEventTypeResponse> types = (rawTypes == null || rawTypes.isEmpty())
                ? List.of()
                : rawTypes.stream()
                .filter(type -> type.getConfidence() != null && type.getConfidence() >= 90.0)
                .map(this::toTypeResponse)
                .toList();

        Long mappedRoomId = soundData.getRoom() != null ? soundData.getRoom().getId() : null;

        return new NoiseEventResponse(
                soundData.getId(),
                mappedRoomId,
                soundData.getStartedAt(),
                soundData.getAvgdB(),
                soundData.getMaxdB(),
                types
        );
    }

    private NoiseEventTypeResponse toTypeResponse(SoundType type) {
        return new NoiseEventTypeResponse(
                type.getId(),
                type.getLabel(),
                type.getConfidence()
        );
    }
}
