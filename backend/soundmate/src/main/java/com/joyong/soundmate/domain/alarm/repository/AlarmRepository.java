package com.joyong.soundmate.domain.alarm.repository;

import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AlarmRepository extends JpaRepository<Alarm, Long> {

    // 단건 조회: 내 방으로 온 알람
    Optional<Alarm> findByAlarmIdAndReceiver_Id(Long alarmId, Long receiverRoomId);

    // 벌크 조회: 내 방으로 온 알람들 중 지정 ID
    @Query("""
        select a from Alarm a
         where a.alarmId in :ids
           and a.receiver.id = :receiverRoomId
    """)
    List<Alarm> findAllByIdInAndReceiverId(@Param("ids") Iterable<Long> ids,
                                           @Param("receiverRoomId") Long receiverRoomId);

    // 상태/발송시간 업데이트 (save/merge 대신 이것만 사용)
    @Modifying
    @Query("""
        update Alarm a
           set a.status = :status,
               a.sentAt = :sentAt
         where a.alarmId = :id
    """)
    int updateStatus(@Param("id") Long id,
                     @Param("status") SendStatus status,
                     @Param("sentAt") LocalDateTime sentAt);


    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        update Alarm a
           set a.read = true,
               a.readAt = :now
         where a.alarmId = :alarmId
           and a.receiver.id = :receiverRoomId
           and a.read = false
    """)
    int markReadOne(@Param("alarmId") Long alarmId,
                    @Param("receiverRoomId") Long receiverRoomId,
                    @Param("now") LocalDateTime now);

    /**
     * 벌크 읽음 처리
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        update Alarm a
           set a.read = true,
               a.readAt = :now
         where a.alarmId in :ids
           and a.receiver.id = :receiverRoomId
           and a.read = false
    """)
    int markReadBulk(@Param("ids") Collection<Long> alarmIds,
                     @Param("receiverRoomId") Long receiverRoomId,
                     @Param("now") LocalDateTime now);

    long countByReceiver_IdAndReadFalse(Long receiverRoomId);


    /**
     * 나(보낸이) + 타입
     */
    @Query("""
        select a from Alarm a
        where a.sender.id = :roomId
          and a.type = :type
          and (:lastId is null or a.alarmId < :lastId)
        order by a.alarmId desc
    """)
    Slice<Alarm> findSentByType(@Param("roomId") Long roomId,
                                @Param("type") AlarmType type,
                                @Param("lastId") Long lastId,
                                Pageable pageable);

     // ✅ 본인에게 간 ACK만 (receiver == sender)
     @Query("""
    select a from Alarm a
    where a.sender.id = :roomId
      and a.receiver.id = :roomId     
      and a.type = :type
      and (:lastId is null or a.alarmId < :lastId)
    order by a.alarmId desc
""")
     Slice<Alarm> findSentAckOnly(@Param("roomId") Long roomId,
                                  @Param("type") AlarmType type,
                                  @Param("lastId") Long lastId,
                                  Pageable pageable);

    // ✅ 받은 찌르기(STING) 중에서 '진짜로 남이 나를 찌른 것'만 조회
    @Query("""
        select a from Alarm a
        where a.receiver.id = :roomId
          and a.type = :type
          and a.sender.id <> :roomId      
          and (:lastId is null or a.alarmId < :lastId)
        order by a.alarmId desc
    """)
    Slice<Alarm> findReceivedByType(@Param("roomId") Long roomId,
                                    @Param("type") AlarmType type,
                                    @Param("lastId") Long lastId,
                                    Pageable pageable);

    /**
     * 전체(보낸/받은 모두)
     */
    @Query("""
        select a from Alarm a
        where (a.sender.id = :roomId or a.receiver.id = :roomId)
          and (:lastId is null or a.alarmId < :lastId)
        order by a.alarmId desc
    """)
    Slice<Alarm> findAllForRoom(@Param("roomId") Long roomId,
                                @Param("lastId") Long lastId,
                                Pageable pageable);

    @Query("""
    select a from Alarm a
    where a.sender.id = :roomId
      and a.receiver.id <> :roomId
      and a.type = :type
      and (:lastId is null or a.alarmId < :lastId)
    order by a.alarmId desc
""")
    Slice<Alarm> findSentToOthers(@Param("roomId") Long roomId,
                                  @Param("type") AlarmType type,
                                  @Param("lastId") Long lastId,
                                  Pageable pageable);
    @Query("""
  select count(a)
  from Alarm a
  where a.read = false
    and (
      (a.receiver.id = :roomId and a.type = 'STING' and a.sender.id <> :roomId)
      or (a.receiver.id = :roomId and a.type = 'SELF_WARNING')
    )
""")
    long countUnreadByReceiverPerspective(@Param("roomId") Long roomId);
}