package com.joyong.soundmate.domain.sting.service;

import com.joyong.soundmate.domain.room.entity.Apt;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.AptRepository;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundType;
import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sting.dto.response.NoiseChip;
import com.joyong.soundmate.domain.sting.dto.response.NoiseSourceCard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@Import(NoiseRankingService.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
class NoiseRankingServiceTest {

    private static final Logger log = LoggerFactory.getLogger(NoiseRankingServiceTest.class);

    @Autowired
    private NoiseRankingService rankingService;

    @Autowired
    private SoundDataRepository soundDataRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private AptRepository aptRepository;

    private Room myRoom;
    private Room neighborAbove;
    private Room neighborNextDoor;
    private Room neighborDiagonal;
    private Room neighborFar;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        today = LocalDate.now();
        Apt apt = aptRepository.save(Apt.builder().build());

        myRoom = roomRepository.save(Room.builder()
                .label("502호")
                .floor(5L)
                .stack(2L)
                .apartment(apt)
                .build());

        neighborAbove = roomRepository.save(Room.builder()
                .label("602호")
                .floor(6L)
                .stack(2L)
                .apartment(apt)
                .build());

        neighborNextDoor = roomRepository.save(Room.builder()
                .label("501호")
                .floor(5L)
                .stack(1L)
                .apartment(apt)
                .build());

        neighborDiagonal = roomRepository.save(Room.builder()
                .label("601호")
                .floor(6L)
                .stack(1L)
                .apartment(apt)
                .build());

        neighborFar = roomRepository.save(Room.builder()
                .label("802호")
                .floor(8L)
                .stack(2L)
                .apartment(apt)
                .build());

        seedSoundData();

        log.info("Initialized rooms -> myRoom={}, neighborAbove={}, neighborNextDoor={}, neighborDiagonal={}, neighborFar={}",
                myRoom.getId(), neighborAbove.getId(), neighborNextDoor.getId(), neighborDiagonal.getId(), neighborFar.getId());
    }

    @Test
    void findNeighborSounds_returnsTenRecordsExcludingHomeRoom() {
        LocalDateTime start = today.atStartOfDay();
        LocalDateTime end = today.plusDays(1).atStartOfDay();

       List<SoundData> neighbors = soundDataRepository.findNeighborSounds(myRoom.getId(), start, end);

        log.info("findNeighborSounds returned {} rows (start={}, end={})", neighbors.size(), start, end);
        neighbors.forEach(sd ->
                log.info("  roomId={}, start={}, end={}, avgDb={}, maxDb={}, types={}",
                        sd.getRoom().getId(),
                        sd.getStartedAt(),
                        sd.getEndedAt(),
                        sd.getAvgdB(),
                        sd.getMaxdB(),
                        sd.getTypes().stream()
                                .map(st -> "%s:%.2f".formatted(st.getLabel(), st.getConfidence()))
                                .toList()
                ));

        assertThat(neighbors).hasSize(10);
        assertThat(neighbors)
                .extracting(sd -> sd.getRoom().getId())
                .doesNotContain(myRoom.getId());
    }

    @Test
    void rankByTodayTimeBand_picksHighestScoringNeighborsAndOrdersByScore() {
        List<NoiseSourceCard> cards = rankingService.rankByTodayTimeBand(
                myRoom.getId(), "22:00", "06:00", 4);

        log.info("rankByTodayTimeBand returned {} cards", cards.size());
        cards.forEach(card ->
                log.info("  rank={}, roomId={}, avgDb={}, maxDb={}, score={}, chips={}",
                        card.rank(),
                        card.roomId(),
                        card.avgDb(),
                        card.maxDb(),
                        card.score(),
                        card.chips()
                ));

        assertThat(cards).hasSize(4);
        assertThat(cards)
                .extracting(NoiseSourceCard::roomId)
                .doesNotContain(myRoom.getId());

        NoiseSourceCard first = cards.get(0);
        assertThat(first.roomId()).isEqualTo(neighborAbove.getId());
        assertThat(first.rank()).isEqualTo(1);
        assertThat(first.avgDb()).isEqualTo(82L);
        assertThat(first.maxDb()).isEqualTo(104L);
        assertThat(first.chips()).containsExactly(
                new NoiseChip("런닝머신", 90),
                new NoiseChip("어른 발소리", 10)
        );

        NoiseSourceCard second = cards.get(1);
        assertThat(second.roomId()).isEqualTo(neighborNextDoor.getId());
        assertThat(second.rank()).isEqualTo(2);
        assertThat(second.avgDb()).isEqualTo(76L);
        assertThat(second.maxDb()).isEqualTo(95L);
        assertThat(second.chips()).containsExactly(
                new NoiseChip("가구 이동", 70),
                new NoiseChip("문 여닫음", 20),
                new NoiseChip("강아지", 10)
        );

        NoiseSourceCard third = cards.get(2);
        assertThat(third.roomId()).isEqualTo(neighborDiagonal.getId());
        assertThat(third.rank()).isEqualTo(3);
        assertThat(third.avgDb()).isEqualTo(68L);
        assertThat(third.maxDb()).isEqualTo(88L);
        assertThat(third.chips()).containsExactly(
                new NoiseChip("드럼 세탁기", 100)
        );

        NoiseSourceCard fourth = cards.get(3);
        assertThat(fourth.roomId()).isEqualTo(neighborFar.getId());
        assertThat(fourth.rank()).isEqualTo(4);
        assertThat(fourth.avgDb()).isEqualTo(65L);
        assertThat(fourth.maxDb()).isEqualTo(90L);
        assertThat(fourth.chips()).containsExactly(
                new NoiseChip("망치 소리", 100)
        );

        assertThat(first.score()).isGreaterThan(second.score());
        assertThat(second.score()).isGreaterThan(third.score());
        assertThat(third.score()).isGreaterThan(fourth.score());
    }

    private void seedSoundData() {
        persistSound(neighborAbove, time(23, 5), time(23, 25), 70, 82, 104,
                type(SoundLabel.TREADMILL_RUN, 90),
                type(SoundLabel.ADULT_FOOTSTEP, 10));

        persistSound(neighborAbove, time(0, 30), time(0, 50), 62, 70, 85,
                type(SoundLabel.DOOR_CLOSE, 60));

        persistSound(neighborAbove, time(13, 0), time(13, 20), 55, 60, 70,
                type(SoundLabel.DOG_BARK, 50));

        persistSound(neighborNextDoor, time(22, 40), time(23, 0), 68, 76, 95,
                type(SoundLabel.FURNITURE_DRAG, 70),
                type(SoundLabel.DOOR_CLOSE, 20),
                type(SoundLabel.DOG_BARK, 10));

        persistSound(neighborNextDoor, time(15, 0), time(15, 20), 50, 55, 65,
                type(SoundLabel.CAT_MEOW, 45));

        persistSound(neighborDiagonal, time(1, 10), time(1, 35), 60, 68, 88,
                type(SoundLabel.WASHER_DRUM, 80));

        persistSound(neighborDiagonal, time(11, 0), time(11, 30), 45, 50, 60,
                type(SoundLabel.VIOLIN, 40));

        persistSound(neighborFar, time(23, 10), time(23, 30), 60, 65, 90,
                type(SoundLabel.HAMMER, 75));

        persistSound(neighborFar, time(2, 0), time(2, 20), 58, 64, 85,
                type(SoundLabel.SHOWER, 55));

        persistSound(neighborFar, time(9, 0), time(9, 20), 35, 40, 50,
                type(SoundLabel.PIANO, 50));

        persistSound(myRoom, time(22, 20), time(22, 45), 65, 78, 90,
                type(SoundLabel.HAMMER, 80));
    }

    private LocalDateTime time(int hour, int minute) {
        return today.atTime(hour, minute);
    }

    private SoundData persistSound(Room room, LocalDateTime start, LocalDateTime end,
                                   long startDb, long avgDb, long maxDb, SoundType... types) {
        SoundData data = SoundData.builder()
                .room(room)
                .startedAt(start)
                .endedAt(end)
                .startdB(startDb)
                .avgdB(avgDb)
                .maxdB(maxDb)
                .build();
        for (SoundType type : types) {
            data.addType(type);
        }
        return soundDataRepository.save(data);
    }

    private SoundType type(SoundLabel label, double confidence) {
        return SoundType.builder()
                .label(label)
                .confidence(confidence)
                .build();
    }
}
