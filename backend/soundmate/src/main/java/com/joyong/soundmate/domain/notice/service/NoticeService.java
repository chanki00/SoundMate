package com.joyong.soundmate.domain.notice.service;

import com.joyong.soundmate.domain.notice.dto.request.NoticeCreateRequest;
import com.joyong.soundmate.domain.notice.dto.response.NoticeResponse;
import com.joyong.soundmate.domain.notice.entity.Notice;
import com.joyong.soundmate.domain.notice.repository.NoticeRepository;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.notice.enums.NoiseLevel;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoticeService {

    private static final LocalTime MIN_ALLOWED = LocalTime.of(9, 0);
    private static final LocalTime MAX_ALLOWED = LocalTime.of(21, 0);

    private final NoticeRepository noticeRepository;
    private final RoomRepository roomRepository;

    public List<NoticeResponse> getNotices(Long roomId) {
        List<Notice> notices;
        if (roomId == null) {
            notices = noticeRepository.findAllByRoomIsNullOrderByStartDateDescStartTimeDesc();
        } else {
            if (!roomRepository.existsById(roomId)) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found: " + roomId);
            }
            notices = noticeRepository.findAllByRoom_IdOrRoomIsNullOrderByStartDateDescStartTimeDesc(roomId);
        }
        return notices.stream()
                .map(NoticeResponse::from)
                .toList();
    }

    @Transactional
    public NoticeResponse createNotice(NoticeCreateRequest request) {
        validateDateRange(request.startDate(), request.endDate());
        validateTimes(request.startTime(), request.endTime());

        Room room = null;
        if (request.roomId() != null) {
            room = roomRepository.findById(request.roomId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found: " + request.roomId()));
            if (request.noiseLevel() != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "noiseLevel is only allowed for building notices");
            }
        } else {
            ensureNoiseLevelProvided(request.noiseLevel());
        }

        LocalDateTime startDate = request.startDate().atStartOfDay();
        LocalDateTime endDate = request.endDate().atStartOfDay();
        LocalDateTime startTime = request.startDate().atTime(request.startTime());
        LocalDateTime endTime = request.endDate().atTime(request.endTime());

        Notice notice = Notice.builder()
                .room(room)
                .content(request.content())
                .startDate(startDate)
                .endDate(endDate)
                .startTime(startTime)
                .endTime(endTime)
                .noiseLevel(request.noiseLevel())
                .build();

        return NoticeResponse.from(noticeRepository.save(notice));
    }

    @Transactional
    public void deleteNotice(Long noticeId) {
        Notice notice = noticeRepository.findById(noticeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notice not found: " + noticeId));
        noticeRepository.delete(notice);
    }

    private void validateDateRange(LocalDate startDate, LocalDate endDate) {
        if (startDate.isAfter(endDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "startDate must be before or equal to endDate");
        }
    }

    private void validateTimes(LocalTime startTime, LocalTime endTime) {
        if (startTime.isAfter(endTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "startTime must be before or equal to endTime");
        }
        if (!isOnTheHour(startTime) || !isOnTheHour(endTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "startTime and endTime must be on the hour");
        }
        if (startTime.isBefore(MIN_ALLOWED) || endTime.isAfter(MAX_ALLOWED)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Notices are allowed only between 09:00 and 21:00");
        }
    }

    private void ensureNoiseLevelProvided(NoiseLevel noiseLevel) {
        if (noiseLevel == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "noiseLevel is required for building notices");
        }
    }

    private boolean isOnTheHour(LocalTime value) {
        return value.getMinute() == 0 && value.getSecond() == 0 && value.getNano() == 0;
    }
}
