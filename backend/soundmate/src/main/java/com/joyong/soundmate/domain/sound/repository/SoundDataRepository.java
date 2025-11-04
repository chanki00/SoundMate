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
    where sd.room.id <> :homeId
      and (
          (sd.startedAt <= :end and sd.endedAt >= :start)
          or (sd.startedAt between :start and :end)
      )
    """)
    List<SoundData> findNeighborSounds(@Param("homeId") Long homeId,
                                       @Param("start") LocalDateTime start,
                                       @Param("end") LocalDateTime end);

    @Query("""
    select distinct sd
    from SoundData sd
    left join fetch sd.types st
    where sd.room.id = :roomId
      and (
          (sd.startedAt <= :end and sd.endedAt >= :start)
          or (sd.startedAt between :start and :end)
      )
    order by sd.startedAt desc
    """)
    List<SoundData> findMyNoiseEvents(@Param("roomId") Long roomId,
                                      @Param("start") LocalDateTime start,
                                      @Param("end") LocalDateTime end);

}
