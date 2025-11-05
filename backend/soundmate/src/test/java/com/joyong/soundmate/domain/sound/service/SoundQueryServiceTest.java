package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.room.entity.Apt;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.AptRepository;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.dto.response.NoiseEventResponse;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundType;
import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@Import(SoundQueryService.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
@TestPropertySource(properties = "spring.sql.init.mode=never")
class SoundQueryServiceTest {

    private static final Logger log = LoggerFactory.getLogger(SoundQueryServiceTest.class);

    @Autowired
    private SoundQueryService soundQueryService;

    @Autowired
    private SoundDataRepository soundDataRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private AptRepository aptRepository;

    @Test
    void getMyNoiseEvents_returnsEventsWithinRequestedRange() {
        Apt apt = aptRepository.save(Apt.builder().build());

        Room myRoom = roomRepository.save(Room.builder()
                .label("202호")
                .floor(2L)
                .stack(2L)
                .apartment(apt)
                .build());

        LocalDateTime base = LocalDateTime.now().withNano(0);

        log.info("Set up room id={} label={} baseTime={}", myRoom.getId(), myRoom.getLabel(), base);

        SoundData recentEvent = SoundData.builder()
                .room(myRoom)
                .startedAt(base.minusMinutes(30))
                .endedAt(base.minusMinutes(10))
                .startdB(95L)
                .avgdB(100L)
                .maxdB(110L)
                .build();
        recentEvent.addType(SoundType.builder()
                .label(SoundLabel.HAMMER)
                .confidence(80.0)
                .build());
        recentEvent = soundDataRepository.save(recentEvent);
        log.info("Saved recentEvent id={} start={} end={} avgDb={} maxDb={}",
                recentEvent.getId(),
                recentEvent.getStartedAt(),
                recentEvent.getEndedAt(),
                recentEvent.getAvgdB(),
                recentEvent.getMaxdB());

        SoundData olderEvent = soundDataRepository.save(
                SoundData.builder()
                        .room(myRoom)
                        .startedAt(base.minusHours(3))
                        .endedAt(base.minusHours(2))
                        .startdB(70L)
                        .avgdB(75L)
                        .maxdB(82L)
                        .build()
        );
        log.info("Saved olderEvent id={} start={} end={} avgDb={} maxDb={}",
                olderEvent.getId(),
                olderEvent.getStartedAt(),
                olderEvent.getEndedAt(),
                olderEvent.getAvgdB(),
                olderEvent.getMaxdB());

        SoundData ignoredEvent = soundDataRepository.save(
                SoundData.builder()
                        .room(myRoom)
                        .startedAt(base.minusHours(6))
                        .endedAt(base.minusHours(5))
                        .startdB(50L)
                        .avgdB(55L)
                        .maxdB(60L)
                        .build()
        );
        log.info("Saved ignoredEvent id={} start={} end={} avgDb={} maxDb={}",
                ignoredEvent.getId(),
                ignoredEvent.getStartedAt(),
                ignoredEvent.getEndedAt(),
                ignoredEvent.getAvgdB(),
                ignoredEvent.getMaxdB());

        LocalDateTime rangeStart = base.minusHours(4);
        LocalDateTime rangeEnd = base;
        log.info("Requesting noise events for roomId={} from {} to {}", myRoom.getId(), rangeStart, rangeEnd);

        List<NoiseEventResponse> responses = soundQueryService.getMyNoiseEvents(
                myRoom.getId(),
                rangeStart,
                rangeEnd
        );

        log.info("Received {} events", responses.size());

        responses.forEach(event -> log.info(
                "NoiseEvent id={} roomId={} start={} end={} avgDb={} maxDb={} types={}",
                event.soundDataId(),
                event.roomId(),
                event.startedAt(),
                event.endedAt(),
                event.avgDb(),
                event.maxDb(),
                event.types()
        ));

        assertThat(responses).hasSize(2);
        assertThat(responses.get(0).soundDataId()).isEqualTo(recentEvent.getId());
        assertThat(responses.get(0).types()).hasSize(1);
        assertThat(responses.get(0).types().get(0).label()).isEqualTo(SoundLabel.HAMMER);

        assertThat(responses.get(1).soundDataId()).isEqualTo(olderEvent.getId());
        assertThat(responses.get(1).types()).isEmpty();
    }

    @Test
    void getMyNoiseEvents_throwsWhenRoomNotFound() {
        LocalDateTime base = LocalDateTime.now();

        LocalDateTime rangeStart = base.minusHours(1);
        long missingRoomId = 9999L;

        log.info("Expecting ResponseStatusException when requesting roomId={} from {} to {}", missingRoomId, rangeStart, base);

        assertThatThrownBy(() -> soundQueryService.getMyNoiseEvents(
                missingRoomId,
                rangeStart,
                base
        ))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Room not found");
    }
}
