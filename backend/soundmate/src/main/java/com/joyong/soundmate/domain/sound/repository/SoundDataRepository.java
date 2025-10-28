package com.joyong.soundmate.domain.sound.repository;

import com.joyong.soundmate.domain.sound.entity.SoundData;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface SoundDataRepository extends JpaRepository<SoundData, Long> {
    // 우리집 제외, 구간 시간내의 소음
    @Query("""
        select sd
        from SoundData sd
        where sd.householdId <> :homeId
          and (
              (sd.startedAt <= :end and sd.endedAt >= :start)  /* 구간 겹침 */
              or (sd.startedAt >= :start and sd.startedAt <= :end)
          )
    """)
    List<SoundData> findNeighborSounds(
            @Param("homeId") Long homeId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end
    );
}
