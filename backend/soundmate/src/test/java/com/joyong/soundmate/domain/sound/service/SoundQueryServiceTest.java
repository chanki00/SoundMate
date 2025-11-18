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
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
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
                .avgdB(100L)
                .maxdB(110L)
                .build();
        recentEvent.addType(SoundType.builder()
                .label(SoundLabel.HAMMER)
                .confidence(95.0)
                .build());
        recentEvent = soundDataRepository.save(recentEvent);
        log.info("Saved recentEvent id={} start={} avgDb={} maxDb={}",
                recentEvent.getId(),
                recentEvent.getStartedAt(),
                recentEvent.getAvgdB(),
                recentEvent.getMaxdB());

        SoundData olderEvent = soundDataRepository.save(
                SoundData.builder()
                        .room(myRoom)
                        .startedAt(base.minusHours(3))
                        .avgdB(75L)
                        .maxdB(82L)
                        .build()
        );
        log.info("Saved olderEvent id={} start={} avgDb={} maxDb={}",
                olderEvent.getId(),
                olderEvent.getStartedAt(),
                olderEvent.getAvgdB(),
                olderEvent.getMaxdB());

        SoundData ignoredEvent = soundDataRepository.save(
                SoundData.builder()
                        .room(myRoom)
                        .startedAt(base.minusHours(6))
                        .avgdB(55L)
                        .maxdB(60L)
                        .build()
        );
        log.info("Saved ignoredEvent id={} start={} avgDb={} maxDb={}",
                ignoredEvent.getId(),
                ignoredEvent.getStartedAt(),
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
                "NoiseEvent id={} roomId={} start={} avgDb={} maxDb={} types={}",
                event.soundDataId(),
                event.roomId(),
                event.startedAt(),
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
    void getMyNoiseEvents_groupsEventsWithinThreeMinutesAndSelectsHighestMaxDb() {
        Apt apt = aptRepository.save(Apt.builder().build());
        Room myRoom = roomRepository.save(Room.builder()
                .label("203호")
                .floor(2L)
                .stack(2L)
                .apartment(apt)
                .build());

        LocalDateTime base = LocalDateTime.now().withNano(0);

        SoundData earliest = SoundData.builder()
                .room(myRoom)
                .startedAt(base.minusMinutes(20))
                .avgdB(60L)
                .maxdB(70L)
                .build();
        earliest.addType(SoundType.builder()
                .label(SoundLabel.HAMMER)
                .confidence(80.0)
                .build());
        earliest.addType(SoundType.builder()
                .label(SoundLabel.DOG_BARK)
                .confidence(70.0)
                .build());
        earliest = soundDataRepository.save(earliest);

        SoundData louderWithinWindow = SoundData.builder()
                .room(myRoom)
                .startedAt(earliest.getStartedAt().plusMinutes(2))
                .avgdB(65L)
                .maxdB(90L)
                .build();
        louderWithinWindow.addType(SoundType.builder()
                .label(SoundLabel.HAMMER)
                .confidence(85.0)
                .build());
        louderWithinWindow.addType(SoundType.builder()
                .label(SoundLabel.DOG_BARK)
                .confidence(75.0)
                .build());
        louderWithinWindow = soundDataRepository.save(louderWithinWindow);

        SoundData separateCluster = soundDataRepository.save(SoundData.builder()
                .room(myRoom)
                .startedAt(base.minusMinutes(10))
                .avgdB(90L)
                .maxdB(95L)
                .build());

        List<NoiseEventResponse> responses = soundQueryService.getMyNoiseEvents(
                myRoom.getId(),
                base.minusMinutes(40),
                base
        );

        assertThat(responses).hasSize(2);
        assertThat(responses.get(0).soundDataId()).isEqualTo(separateCluster.getId());
        assertThat(responses.get(1).soundDataId()).isEqualTo(louderWithinWindow.getId());
        assertThat(responses.get(1).soundDataId()).isNotEqualTo(earliest.getId());
    }

    @Test
    void getMyNoiseEvents_keepsEventsWithDifferentConfidenceOrdersWithinWindow() {
        Apt apt = aptRepository.save(Apt.builder().build());
        Room myRoom = roomRepository.save(Room.builder()
                .label("205호")
                .floor(2L)
                .stack(2L)
                .apartment(apt)
                .build());

        LocalDateTime base = LocalDateTime.now().withNano(0);

        SoundData orderABC = SoundData.builder()
                .room(myRoom)
                .startedAt(base.minusMinutes(5))
                .avgdB(70L)
                .maxdB(75L)
                .build();
        orderABC.addType(SoundType.builder()
                .label(SoundLabel.HAMMER)
                .confidence(95.0)
                .build());
        orderABC.addType(SoundType.builder()
                .label(SoundLabel.DOG_BARK)
                .confidence(90.0)
                .build());
        orderABC.addType(SoundType.builder()
                .label(SoundLabel.PIANO)
                .confidence(80.0)
                .build());
        soundDataRepository.save(orderABC);

        SoundData orderBAC = SoundData.builder()
                .room(myRoom)
                .startedAt(orderABC.getStartedAt().plusMinutes(1))
                .avgdB(72L)
                .maxdB(78L)
                .build();
        orderBAC.addType(SoundType.builder()
                .label(SoundLabel.DOG_BARK)
                .confidence(96.0)
                .build());
        orderBAC.addType(SoundType.builder()
                .label(SoundLabel.HAMMER)
                .confidence(92.0)
                .build());
        orderBAC.addType(SoundType.builder()
                .label(SoundLabel.PIANO)
                .confidence(70.0)
                .build());
        soundDataRepository.save(orderBAC);

        List<NoiseEventResponse> responses = soundQueryService.getMyNoiseEvents(
                myRoom.getId(),
                base.minusMinutes(30),
                base
        );

        assertThat(responses).hasSize(2);
        List<List<SoundLabel>> labelOrders = responses.stream()
                .map(response -> response.types().stream()
                        .map(type -> type.label())
                        .toList())
                .toList();
        assertThat(labelOrders).containsExactlyInAnyOrder(
                List.of(SoundLabel.HAMMER, SoundLabel.DOG_BARK, SoundLabel.PIANO),
                List.of(SoundLabel.DOG_BARK, SoundLabel.HAMMER, SoundLabel.PIANO)
        );
    }

    @Test
    void getMyNoiseEvents_returnsTopThreeTypesSortedByConfidence() {
        Apt apt = aptRepository.save(Apt.builder().build());
        Room myRoom = roomRepository.save(Room.builder()
                .label("204호")
                .floor(2L)
                .stack(2L)
                .apartment(apt)
                .build());

        LocalDateTime base = LocalDateTime.now().withNano(0);

        SoundData event = SoundData.builder()
                .room(myRoom)
                .startedAt(base.minusMinutes(5))
                .avgdB(80L)
                .maxdB(85L)
                .build();

        event.addType(SoundType.builder()
                .label(SoundLabel.HAMMER)
                .confidence(95.0)
                .build());

        event.addType(SoundType.builder()
                .label(SoundLabel.CAT_MEOW)
                .confidence(40.0)
                .build());

        event.addType(SoundType.builder()
                .label(SoundLabel.DOG_BARK)
                .confidence(80.0)
                .build());

        event.addType(SoundType.builder()
                .label(SoundLabel.PIANO)
                .confidence(10.0)
                .build());

        event = soundDataRepository.save(event);

        List<NoiseEventResponse> responses = soundQueryService.getMyNoiseEvents(
                myRoom.getId(),
                base.minusMinutes(30),
                base
        );

        assertThat(responses).hasSize(1);
        assertThat(responses.get(0).types()).hasSize(3);
        assertThat(responses.get(0).types().get(0).label()).isEqualTo(SoundLabel.HAMMER);
        assertThat(responses.get(0).types().get(1).label()).isEqualTo(SoundLabel.DOG_BARK);
        assertThat(responses.get(0).types().get(2).label()).isEqualTo(SoundLabel.CAT_MEOW);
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
