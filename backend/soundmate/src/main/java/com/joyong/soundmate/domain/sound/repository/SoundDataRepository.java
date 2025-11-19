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
    select distinct sd
    from SoundData sd
    left join fetch sd.types st
    where sd.room.id <> :homeId
      and sd.startedAt between :start and :end
    """)
    List<SoundData> findNeighborSounds(@Param("homeId") Long homeId,
                                       @Param("start") LocalDateTime start,
                                       @Param("end") LocalDateTime end);

    @Query("""
    select distinct sd
    from SoundData sd
    left join fetch sd.types st
    where sd.room.id = :roomId
      and sd.startedAt between :start and :end
    order by sd.startedAt desc
    """)
    List<SoundData> findMyNoiseEvents(@Param("roomId") Long roomId,
                                      @Param("start") LocalDateTime start,
                                      @Param("end") LocalDateTime end);

    @Query("""
    select distinct sd
    from SoundData sd
    join fetch sd.room r
    left join fetch sd.stems stems
    where sd.startedAt between :start and :end
      and r.id <> :excludeRoomId
      and (:aptId is null or r.apartment.id = :aptId)
      and (
          :victimFloor is null
          or r.floor is null
          or ABS(r.floor - :victimFloor) <= :maxFloorDiff
      )
    order by sd.startedAt desc
    """)
    List<SoundData> findNearbyCandidates(@Param("start") LocalDateTime start,
                                         @Param("end") LocalDateTime end,
                                         @Param("excludeRoomId") Long excludeRoomId,
                                         @Param("aptId") Long aptId,
                                         @Param("victimFloor") Long victimFloor,
                                         @Param("maxFloorDiff") Integer maxFloorDiff);

}
