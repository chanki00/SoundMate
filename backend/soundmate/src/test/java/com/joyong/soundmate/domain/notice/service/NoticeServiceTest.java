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
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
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
    void createNotice_buildingLevel_succeeds() {
        NoticeCreateRequest request = new NoticeCreateRequest(
                null,
                "전 세대 공지입니다.",
                LocalDate.of(2025, 11, 3),
                LocalDate.of(2025, 11, 5),
                LocalTime.of(9, 0),
                LocalTime.of(21, 0),
                NoiseLevel.NORMAL
        );

        log.info("Creating building-wide notice: {}", request);
        NoticeResponse response = noticeService.createNotice(request);
        log.info("Created notice with id={}", response.noticeId());

        assertThat(response.noticeId()).isNotNull();
        assertThat(response.roomId()).isNull();
        assertThat(noticeRepository.count()).isEqualTo(1);
    }

    @Test
    void createNotice_rejectsNonHourlyTimes() {
        NoticeCreateRequest request = new NoticeCreateRequest(
                null,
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
    void getNotices_returnsRoomSpecificAndBuildingNotices() {
        Apt apt = aptRepository.save(Apt.builder().build());

        Room room = roomRepository.save(Room.builder()
                .label("202호")
                .floor(2L)
                .stack(2L)
                .apartment(apt)
                .build());

        LocalDate buildingStartDate = LocalDate.of(2025, 11, 3);
        LocalDate buildingEndDate = LocalDate.of(2025, 11, 5);
        Notice buildingNotice = noticeRepository.save(Notice.builder()
                .content("모든 세대 공지")
                .startDate(buildingStartDate.atStartOfDay())
                .endDate(buildingEndDate.atStartOfDay())
                .startTime(buildingStartDate.atTime(LocalTime.of(9, 0)))
                .endTime(buildingEndDate.atTime(LocalTime.of(21, 0)))
                .noiseLevel(NoiseLevel.VERYHIGH)
                .build());

        LocalDate roomNoticeDate = LocalDate.of(2025, 11, 4);
        Notice roomNotice = noticeRepository.save(Notice.builder()
                .room(room)
                .content("202호 전용 공지")
                .startDate(roomNoticeDate.atStartOfDay())
                .endDate(roomNoticeDate.atStartOfDay())
                .startTime(roomNoticeDate.atTime(LocalTime.of(10, 0)))
                .endTime(roomNoticeDate.atTime(LocalTime.of(12, 0)))
                .noiseLevel(null)
                .build());

        List<NoticeResponse> roomResponses = noticeService.getNotices(room.getId());
        List<NoticeResponse> buildingResponses = noticeService.getNotices(null);

        log.info("Room {} received notices: {}", room.getId(), roomResponses);
        log.info("Building notices: {}", buildingResponses);

        assertThat(roomResponses)
                .extracting(NoticeResponse::noticeId)
                .containsExactly(roomNotice.getId(), buildingNotice.getId());

        assertThat(buildingResponses)
                .extracting(NoticeResponse::noticeId)
                .containsExactly(buildingNotice.getId());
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
    void createNotice_requiresNoiseLevelForBuildingNotice() {
        NoticeCreateRequest request = new NoticeCreateRequest(
                null,
                "소음 안내",
                LocalDate.of(2025, 11, 3),
                LocalDate.of(2025, 11, 4),
                LocalTime.of(9, 0),
                LocalTime.of(21, 0),
                null
        );

        log.info("Expecting requirement violation when building notice has no noiseLevel");
        assertThatThrownBy(() -> noticeService.createNotice(request))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("noiseLevel is required");
    }

    @Test
    void deleteNotice_removesExistingNotice() {
        LocalDate noticeDate = LocalDate.of(2025, 11, 3);
        Notice notice = noticeRepository.save(Notice.builder()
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
}
