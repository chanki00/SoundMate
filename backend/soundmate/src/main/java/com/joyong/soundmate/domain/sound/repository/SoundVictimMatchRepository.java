package com.joyong.soundmate.domain.sound.repository;

import com.joyong.soundmate.domain.sound.entity.SoundVictimMatch;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SoundVictimMatchRepository extends JpaRepository<SoundVictimMatch, Long> {

    boolean existsBySoundData_IdAndVictimRoom_IdAndVictimTimeAndStemType(
            Long soundDataId,
            Long victimRoomId,
            LocalDateTime victimTime,
            String stemType
    );

    @Query("""
    select distinct svm
    from SoundVictimMatch svm
    join fetch svm.soundData sd
    join fetch sd.room sr
    left join fetch sd.types st
    where svm.victimRoom.id = :victimRoomId
      and svm.victimTime between :start and :end
    """)
    List<SoundVictimMatch> findDetailedMatches(
            @Param("victimRoomId") Long victimRoomId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end
    );
}
