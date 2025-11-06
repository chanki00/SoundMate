package com.joyong.soundmate.domain.sting.service;

import com.joyong.soundmate.domain.manager.entity.Manager;
import com.joyong.soundmate.domain.manager.entity.ManagerReport;
import com.joyong.soundmate.domain.manager.repository.ManagerReportRepository;
import com.joyong.soundmate.domain.manager.repository.ManagerRepository;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sting.dto.request.StingCreateRequest;
import com.joyong.soundmate.domain.sting.dto.request.StingWarningRequest;
import com.joyong.soundmate.domain.sting.dto.response.StingResponse;
import com.joyong.soundmate.domain.sting.dto.response.StingWarningResponse;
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
    private final ManagerRepository managerRepository;
    private final ManagerReportRepository managerReportRepository;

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
        System.out.println("[DEBUG] Sting saved size = " + saved.size());
        eventPublisher.publishEvent(new StingCreatedEvent(saved));
        System.out.println("[DEBUG] StingCreatedEvent published");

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

    @Transactional
    public StingWarningResponse createWarning(StingWarningRequest request) {
        Room victimRoom = roomRepository.findById(request.victimRoomId())
                .orElseThrow(() -> new IllegalArgumentException("Victim room not found: id=" + request.victimRoomId()));

        Room stingerRoom = null;
        if (request.stingerRoomId() != null) {
            stingerRoom = roomRepository.findById(request.stingerRoomId())
                    .orElseThrow(() -> new IllegalArgumentException("Stinger room not found: id=" + request.stingerRoomId()));
        }

        Sting sting = stingRepository.save(Sting.builder()
                .victimRoom(victimRoom)
                .stingerRoom(stingerRoom)
                .avgDb(request.avgDb())
                .maxDb(request.maxDb())
                .noiseType(request.noiseType())
                .createdAt(LocalDateTime.now())
                .status(StingStatus.WARNING)
                .build());

        Manager manager = managerRepository.findByAptId(victimRoom.getApartment().getId())
                .orElseThrow(() -> new IllegalArgumentException("Manager not found for apt: id=" + victimRoom.getApartment().getId()));

        if (managerReportRepository.existsBySting(sting)) {
            throw new IllegalStateException("Manager report already exists for sting: id=" + sting.getId());
        }

        ManagerReport managerReport = managerReportRepository.save(ManagerReport.builder()
                .manager(manager)
                .sting(sting)
                .build());

        return new StingWarningResponse(
                managerReport.getId(),
                sting.getId(),
                manager.getId(),
                victimRoom.getId(),
                victimRoom.getLabel(),
                stingerRoom != null ? stingerRoom.getId() : null,
                sting.getNoiseType(),
                sting.getAvgDb(),
                sting.getMaxDb(),
                sting.getStatus().name(),
                sting.getCreatedAt()
        );
    }
}
