package com.joyong.soundmate.domain.sound.repository;

import com.joyong.soundmate.domain.sound.entity.SoundVictimMatch;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SoundVictimMatchRepository extends JpaRepository<SoundVictimMatch, Long> {

    boolean existsBySoundData_IdAndVictimRoom_IdAndVictimTimeAndStemType(
            Long soundDataId,
            Long victimRoomId,
            LocalDateTime victimTime,
            String stemType
    );
}
