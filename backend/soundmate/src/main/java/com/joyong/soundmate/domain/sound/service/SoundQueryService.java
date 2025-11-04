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
        return events.stream()
                .map(this::toResponse)
                .toList();
    }

    private NoiseEventResponse toResponse(SoundData soundData) {
        List<SoundType> rawTypes = soundData.getTypes();
        List<NoiseEventTypeResponse> types = (rawTypes == null || rawTypes.isEmpty())
                ? List.of()
                : rawTypes.stream()
                .map(this::toTypeResponse)
                .toList();

        Long mappedRoomId = soundData.getRoom() != null ? soundData.getRoom().getId() : null;

        return new NoiseEventResponse(
                soundData.getId(),
                mappedRoomId,
                soundData.getStartedAt(),
                soundData.getEndedAt(),
                soundData.getStartdB(),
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
