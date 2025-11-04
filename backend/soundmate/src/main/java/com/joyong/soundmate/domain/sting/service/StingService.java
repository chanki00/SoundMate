package com.joyong.soundmate.domain.sting.service;

import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sting.dto.request.StingCreateRequest;
import com.joyong.soundmate.domain.sting.dto.response.StingResponse;
import com.joyong.soundmate.domain.sting.entity.Sting;
import com.joyong.soundmate.domain.sting.enums.StingStatus;
import com.joyong.soundmate.domain.sting.event.StingCreatedEvent;
import com.joyong.soundmate.domain.sting.repository.StingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

import static java.util.stream.Collectors.toMap;
import static java.util.stream.Collectors.toSet;

@Service
@RequiredArgsConstructor
public class StingService {
    private final StingRepository stingRepository;
    private final RoomRepository roomRepository;
    private final ApplicationEventPublisher eventPublisher;
    @Transactional
    public List<StingResponse> createAll(List<StingCreateRequest> requests) {
        // 1) 필요한 room을 한 번에 로드(존재 검증)
        Set<Long> ids = new HashSet<>();
        ids.addAll(requests.stream().map(StingCreateRequest::victimRoomId).collect(toSet()));
        ids.addAll(requests.stream().map(StingCreateRequest::stingerRoomId).collect(toSet()));

        Map<Long, Room> roomMap = roomRepository.findAllById(ids).stream()
                .collect(toMap(Room::getId, Function.identity()));

        for (Long id : ids) {
            if (!roomMap.containsKey(id)) {
                throw new IllegalArgumentException("Room not found: id=" + id);
            }
        }

        // 2) 엔티티 생성 & 저장
        List<Sting> saved = stingRepository.saveAll(
                requests.stream().map(req -> Sting.builder()
                        .victimRoom(roomMap.get(req.victimRoomId()))
                        .stingerRoom(roomMap.get(req.stingerRoomId()))
                        .avgDb(req.avgDb())
                        .maxDb(req.maxDb())
                        .noiseType(req.noiseType())
                        .createdAt(LocalDateTime.now())
                        .status(StingStatus.STING)
                        .build()
                ).toList()
        );

        // 3) 🔔 알림: 트랜잭션 커밋 후 alarm 모듈이 처리하도록 이벤트 발행
        eventPublisher.publishEvent(new StingCreatedEvent(saved));

        // 4) 응답 DTO 매핑
        return saved.stream().map(s -> new StingResponse(
                s.getId(),
                s.getVictimRoom().getId(),
                s.getVictimRoom().getLabel(),
                s.getStingerRoom() != null ? s.getStingerRoom().getId() : null,
                s.getStingerRoom() != null ? s.getStingerRoom().getLabel() : null,
                s.getAvgDb(),
                s.getMaxDb(),
                s.getNoiseType(),
                s.getStatus().name(),
                s.getCreatedAt()
        )).toList();
    }
}
