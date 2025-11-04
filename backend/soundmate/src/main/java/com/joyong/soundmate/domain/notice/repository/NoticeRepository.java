package com.joyong.soundmate.domain.notice.repository;

import com.joyong.soundmate.domain.notice.entity.Notice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NoticeRepository extends JpaRepository<Notice, Long> {

    List<Notice> findAllByRoomIsNullOrderByStartDateDescStartTimeDesc();

    List<Notice> findAllByRoom_IdOrRoomIsNullOrderByStartDateDescStartTimeDesc(Long roomId);
}
