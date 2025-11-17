package com.joyong.soundmate.domain.sting.service;

import com.joyong.soundmate.domain.manager.entity.Manager;
import com.joyong.soundmate.domain.manager.entity.ManagerReport;
import com.joyong.soundmate.domain.manager.repository.ManagerReportRepository;
import com.joyong.soundmate.domain.manager.repository.ManagerRepository;
import com.joyong.soundmate.domain.room.entity.Apt;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.AptRepository;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sting.dto.request.StingWarningRequest;
import com.joyong.soundmate.domain.sting.dto.response.StingWarningResponse;
import com.joyong.soundmate.domain.sting.entity.Sting;
import com.joyong.soundmate.domain.sting.enums.StingStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.junit.jupiter.SpringExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@ExtendWith(SpringExtension.class)
@DataJpaTest
@Import(StingService.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class StingServiceTest {

    private static final Logger log = LoggerFactory.getLogger(StingServiceTest.class);

    @Autowired
    private StingService stingService;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private AptRepository aptRepository;

    @Autowired
    private ManagerRepository managerRepository;

    @Autowired
    private ManagerReportRepository managerReportRepository;

    private Apt apt;
    private Room victimRoom;
    private Room stingerRoom;

    @BeforeEach
    void setUp() {
        apt = aptRepository.save(Apt.builder().build());
        victimRoom = roomRepository.save(Room.builder()
                .apartment(apt)
                .label("101호")
                .floor(1L)
                .stack(1L)
                .build());
        stingerRoom = roomRepository.save(Room.builder()
                .apartment(apt)
                .label("202호")
                .floor(2L)
                .stack(2L)
                .build());
    }

    @Test
    void createWarning_persistsStingAndManagerReport() {
        Manager manager = managerRepository.save(Manager.builder()
                .apt(apt)
                .build());

        StingWarningRequest request = new StingWarningRequest(
                victimRoom.getId(),
                stingerRoom.getId(),
                68L,
                95L,
                "TV"
        );

        StingWarningResponse response = stingService.createWarning(request);
        log.info("createWarning response={}", response);

        assertThat(response.managerReportId()).isNotNull();
        assertThat(response.stingId()).isNotNull();
        assertThat(response.managerId()).isEqualTo(manager.getId());
        assertThat(response.victimRoomId()).isEqualTo(victimRoom.getId());
        assertThat(response.stingerRoomId()).isEqualTo(stingerRoom.getId());
        assertThat(response.status()).isEqualTo(StingStatus.WARNING.name());

        ManagerReport savedReport = managerReportRepository.findById(response.managerReportId()).orElseThrow();
        Sting savedSting = savedReport.getSting();

        log.info("persisted managerReportId={}, stingId={}, managerId={}, noiseType={}, avgDb={}, maxDb={}",
                savedReport.getId(),
                savedSting.getId(),
                savedReport.getManager().getId(),
                savedSting.getNoiseType(),
                savedSting.getAvgDb(),
                savedSting.getMaxDb());

        assertThat(savedSting.getStatus()).isEqualTo(StingStatus.WARNING);
        assertThat(managerReportRepository.existsBySting(savedSting)).isTrue();
    }

    @Test
    void createWarning_withoutManager_throwsException() {
        StingWarningRequest request = new StingWarningRequest(
                victimRoom.getId(),
                null,
                70L,
                100L,
                "드럼"
        );

        assertThatThrownBy(() -> stingService.createWarning(request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Manager not found");
    }
}
