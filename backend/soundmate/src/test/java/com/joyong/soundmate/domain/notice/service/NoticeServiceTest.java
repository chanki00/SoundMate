package com.joyong.soundmate.domain.notice.service;

import com.joyong.soundmate.domain.notice.dto.request.NoticeCreateRequest;
import com.joyong.soundmate.domain.notice.dto.response.NoticeResponse;
import com.joyong.soundmate.domain.notice.entity.Notice;
import com.joyong.soundmate.domain.notice.repository.NoticeRepository;
import com.joyong.soundmate.domain.room.entity.Apt;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.AptRepository;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.notice.enums.NoiseLevel;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@Import(NoticeService.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@TestPropertySource(properties = "spring.sql.init.mode=never")
class NoticeServiceTest {

    private static final Logger log = LoggerFactory.getLogger(NoticeServiceTest.class);

    @Autowired
    private NoticeService noticeService;

    @Autowired
    private NoticeRepository noticeRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private AptRepository aptRepository;

    @Test
    void createNotice_forRoom_succeeds() {
        Room room = createRoom("101호");

        NoticeCreateRequest request = new NoticeCreateRequest(
                room.getId(),
                "세대 공지입니다.",
                LocalDate.of(2025, 11, 3),
                LocalDate.of(2025, 11, 5),
                LocalTime.of(9, 0),
                LocalTime.of(21, 0),
                NoiseLevel.NORMAL
        );

        log.info("Creating room notice: {}", request);
        NoticeResponse response = noticeService.createNotice(request);
        log.info("Created notice with id={}", response.noticeId());

        assertThat(response.noticeId()).isNotNull();
        assertThat(response.roomId()).isEqualTo(room.getId());
        assertThat(noticeRepository.count()).isEqualTo(1);
    }

    @Test
    void createNotice_rejectsNonHourlyTimes() {
        Room room = createRoom("102호");

        NoticeCreateRequest request = new NoticeCreateRequest(
                room.getId(),
                "잘못된 시간",
                LocalDate.of(2025, 11, 3),
                LocalDate.of(2025, 11, 3),
                LocalTime.of(9, 30),
                LocalTime.of(10, 0),
                NoiseLevel.HIGH
        );

        log.info("Expecting failure due to non-hourly start time: {}", request.startTime());
        assertThatThrownBy(() -> noticeService.createNotice(request))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("on the hour");
    }

    @Test
    void getNotices_excludesProvidedRoomFromResults() {
        Room roomA = createRoom("201호");
        Room roomB = createRoom("202호");

        LocalDate earlierDate = LocalDate.of(2025, 11, 4);
        Notice roomNotice = noticeRepository.save(Notice.builder()
                .room(roomA)
                .content("201호 전용 공지")
                .startDate(earlierDate.atStartOfDay())
                .endDate(earlierDate.atStartOfDay())
                .startTime(earlierDate.atTime(LocalTime.of(10, 0)))
                .endTime(earlierDate.atTime(LocalTime.of(12, 0)))
                .noiseLevel(null)
                .build());

        LocalDate laterDate = LocalDate.of(2025, 11, 5);
        Notice otherRoomNotice = noticeRepository.save(Notice.builder()
                .room(roomB)
                .content("202호 전용 공지")
                .startDate(laterDate.atStartOfDay())
                .endDate(laterDate.atStartOfDay())
                .startTime(laterDate.atTime(LocalTime.of(11, 0)))
                .endTime(laterDate.atTime(LocalTime.of(13, 0)))
                .noiseLevel(NoiseLevel.LOW)
                .build());

        List<NoticeResponse> roomAExcludedResponses = noticeService.getNotices(roomA.getId());
        List<NoticeResponse> roomBExcludedResponses = noticeService.getNotices(roomB.getId());
        List<NoticeResponse> allResponses = noticeService.getNotices(null);

        log.info("Room {} excluded notices: {}", roomA.getId(), roomAExcludedResponses);
        log.info("Room {} excluded notices: {}", roomB.getId(), roomBExcludedResponses);
        log.info("All notices: {}", allResponses);

        assertThat(roomAExcludedResponses)
                .extracting(NoticeResponse::noticeId)
                .containsExactly(otherRoomNotice.getId());

        assertThat(roomBExcludedResponses)
                .extracting(NoticeResponse::noticeId)
                .containsExactly(roomNotice.getId());

        assertThat(allResponses)
                .extracting(NoticeResponse::noticeId)
                .containsExactly(otherRoomNotice.getId(), roomNotice.getId());
    }

    @Test
    void createNotice_throwsWhenRoomMissing() {
        NoticeCreateRequest request = new NoticeCreateRequest(
                999L,
                "존재하지 않는 세대 공지",
                LocalDate.of(2025, 11, 3),
                LocalDate.of(2025, 11, 3),
                LocalTime.of(9, 0),
                LocalTime.of(10, 0),
                null
        );

        log.info("Expecting Room not found error for roomId={}", request.roomId());
        assertThatThrownBy(() -> noticeService.createNotice(request))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Room not found");
    }

    @Test
    void createNotice_requiresRoomId() {
        NoticeCreateRequest request = new NoticeCreateRequest(
                null,
                "호실 정보 없이 생성 불가",
                LocalDate.of(2025, 11, 3),
                LocalDate.of(2025, 11, 4),
                LocalTime.of(9, 0),
                LocalTime.of(21, 0),
                NoiseLevel.NORMAL
        );

        log.info("Expecting requirement violation when roomId is missing");
        assertThatThrownBy(() -> noticeService.createNotice(request))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("roomId is required");
    }

    @Test
    void deleteNotice_removesExistingNotice() {
        Room room = createRoom("301호");
        LocalDate noticeDate = LocalDate.of(2025, 11, 3);
        Notice notice = noticeRepository.save(Notice.builder()
                .room(room)
                .content("삭제 테스트 공지")
                .startDate(noticeDate.atStartOfDay())
                .endDate(noticeDate.atStartOfDay())
                .startTime(noticeDate.atTime(LocalTime.of(9, 0)))
                .endTime(noticeDate.atTime(LocalTime.of(10, 0)))
                .noiseLevel(NoiseLevel.HIGH)
                .build());

        log.info("Deleting notice id={}", notice.getId());
        noticeService.deleteNotice(notice.getId());

        assertThat(noticeRepository.findById(notice.getId())).isEmpty();
    }

    @Test
    void deleteNotice_throwsWhenNotFound() {
        long missingId = 999L;
        log.info("Expecting 404 when deleting notice id={}", missingId);
        assertThatThrownBy(() -> noticeService.deleteNotice(missingId))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Notice not found");
    }

    private Room createRoom(String label) {
        Apt apt = aptRepository.save(Apt.builder().build());
        return roomRepository.save(Room.builder()
                .label(label)
                .floor(1L)
                .stack(1L)
                .apartment(apt)
                .build());
    }
}
