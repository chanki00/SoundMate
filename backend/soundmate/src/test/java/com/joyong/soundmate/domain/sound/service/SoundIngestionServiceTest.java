package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.sound.dto.request.SoundDataIngestRequest;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.room.entity.Apt;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.AptRepository;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@Import(SoundIngestionService.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
class SoundIngestionServiceTest {

    private static final Logger log = LoggerFactory.getLogger(SoundIngestionServiceTest.class);

    @Autowired
    private SoundIngestionService ingestionService;

    @Autowired
    private SoundDataRepository soundDataRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private AptRepository aptRepository;

    @Test
    void saveNoiseEvent_persistsEntityWhenThresholdReached() {
        Apt apt = aptRepository.save(Apt.builder().build());

        Room room = roomRepository.save(Room.builder()
                .label("101호")
                .floor(1L)
                .stack(1L)
                .apartment(apt)
                .build());

        LocalDateTime now = LocalDateTime.now();
        SoundDataIngestRequest request = new SoundDataIngestRequest(
                room.getId(),
                now.minusMinutes(10),
                now,
                101L,
                105L,
                110L
        );

        log.info("Running persistence test with request={}", request);
        Long savedId = ingestionService.saveNoiseEvent(request);

        List<SoundData> all = soundDataRepository.findAll();
        assertThat(all).hasSize(1);

        SoundData saved = all.get(0);
        log.info("Retrieved persisted entity id={}, roomId={}, avgDb={}, maxDb={}",
                saved.getId(), saved.getRoom().getId(), saved.getAvgdB(), saved.getMaxdB());
        assertThat(saved.getId()).isEqualTo(savedId);
        assertThat(saved.getRoom().getId()).isEqualTo(room.getId());
        assertThat(saved.getStartedAt()).isEqualTo(request.startedAt());
        assertThat(saved.getEndedAt()).isEqualTo(request.endedAt());
        assertThat(saved.getStartdB()).isEqualTo(request.startDb());
        assertThat(saved.getAvgdB()).isEqualTo(request.avgDb());
        assertThat(saved.getMaxdB()).isEqualTo(request.maxDb());
    }

    @Test
    void isOverThreshold_returnsFalseWhenBelowAllThresholds() {
        LocalDateTime now = LocalDateTime.now();
        SoundDataIngestRequest request = new SoundDataIngestRequest(
                1L,
                now.minusMinutes(5),
                now,
                90L,
                80L,
                95L
        );

        log.info("Validating threshold check with request={}", request);
        assertThat(ingestionService.isOverThreshold(request)).isFalse();
    }
}
