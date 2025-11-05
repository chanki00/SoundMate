package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.room.entity.Apt;
import com.joyong.soundmate.domain.room.entity.Room;
import com.joyong.soundmate.domain.room.repository.AptRepository;
import com.joyong.soundmate.domain.room.repository.RoomRepository;
import com.joyong.soundmate.domain.sound.dto.request.NoiseTypeCreateRequest;
import com.joyong.soundmate.domain.sound.dto.request.SoundTypeUpsertRequest;
import com.joyong.soundmate.domain.sound.entity.SoundData;
import com.joyong.soundmate.domain.sound.entity.SoundType;
import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import com.joyong.soundmate.domain.sound.repository.SoundTypeRepository;
import org.junit.jupiter.api.BeforeEach;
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
import static org.assertj.core.api.Assertions.within;

@DataJpaTest
@Import(SoundClassificationService.class)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
class SoundClassificationServiceTest {

    private static final Logger log = LoggerFactory.getLogger(SoundClassificationServiceTest.class);

    @Autowired
    private SoundClassificationService classificationService;

    @Autowired
    private SoundDataRepository soundDataRepository;

    @Autowired
    private SoundTypeRepository soundTypeRepository;

    @Autowired
    private AptRepository aptRepository;

    @Autowired
    private RoomRepository roomRepository;

    private SoundData soundData;

    @BeforeEach
    void setUp() {
        Apt apt = aptRepository.save(Apt.builder().build());
        Room room = roomRepository.save(Room.builder()
                .apartment(apt)
                .label("101호")
                .floor(1L)
                .stack(1L)
                .build());

        soundData = soundDataRepository.save(SoundData.builder()
                .room(room)
                .startedAt(LocalDateTime.now().minusMinutes(5))
                .endedAt(LocalDateTime.now())
                .avgdB(70L)
                .startdB(65L)
                .maxdB(80L)
                .build());

        log.info("Initialized test data with soundDataId={}, roomId={}", soundData.getId(), room.getId());
    }

    @Test
    void createNoiseType_persistsSingleClassification() {
        NoiseTypeCreateRequest request = new NoiseTypeCreateRequest(
                soundData.getId(),
                SoundLabel.ADULT_FOOTSTEP,
                85.1234567
        );

        log.info("Creating noise type with request={}", request);
        Long savedId = classificationService.createNoiseType(request);

        List<SoundType> all = soundTypeRepository.findAll();
        log.info("Found {} sound types after createNoiseType", all.size());
        assertThat(all).hasSize(1);

        SoundType saved = all.get(0);
        log.info("Persisted sound type id={}, label={}, confidence={}",
                saved.getId(), saved.getLabel(), saved.getConfidence());
        assertThat(saved.getId()).isEqualTo(savedId);
        assertThat(saved.getSoundData().getId()).isEqualTo(soundData.getId());
        assertThat(saved.getLabel()).isEqualTo(SoundLabel.ADULT_FOOTSTEP);
        assertThat(saved.getConfidence()).isCloseTo(85.12346, within(1e-6));
    }

    @Test
    void upsertSoundType_persistsEachItem() {
        SoundTypeUpsertRequest request = new SoundTypeUpsertRequest(
                soundData.getId(),
                List.of(
                        new SoundTypeUpsertRequest.TypeItem(SoundLabel.SHOWER, 55.987654),
                        new SoundTypeUpsertRequest.TypeItem(SoundLabel.VACUUM, 45.123456)
                )
        );

        log.info("Upserting sound types with {} items", request.items().size());
        Long lastId = classificationService.upsertSoundType(request);

        List<SoundType> all = soundTypeRepository.findAll();
        log.info("Retrieved {} sound types after upsert", all.size());
        assertThat(all).hasSize(2);
        assertThat(all).anySatisfy(st -> {
            assertThat(st.getLabel()).isEqualTo(SoundLabel.SHOWER);
            assertThat(st.getConfidence()).isCloseTo(55.98765, within(1e-6));
        });
        assertThat(all).anySatisfy(st -> {
            assertThat(st.getLabel()).isEqualTo(SoundLabel.VACUUM);
            assertThat(st.getConfidence()).isCloseTo(45.12346, within(1e-6));
        });
        Long maxId = all.stream()
                .mapToLong(SoundType::getId)
                .max()
                .orElseThrow();
        assertThat(lastId).isEqualTo(maxId);
    }
}
