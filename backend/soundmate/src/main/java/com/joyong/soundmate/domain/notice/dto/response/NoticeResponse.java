package com.joyong.soundmate.domain.notice.dto.response;

import com.joyong.soundmate.domain.notice.entity.Notice;
import com.joyong.soundmate.domain.room.entity.Room;

import java.time.LocalDate;
import java.time.LocalTime;
import com.joyong.soundmate.domain.notice.enums.NoiseLevel;

public record NoticeResponse(
        Long noticeId,
        Long roomId,
        String roomLabel,
        String content,
        LocalDate startDate,
        LocalDate endDate,
        LocalTime startTime,
        LocalTime endTime,
        NoiseLevel noiseLevel
) {

    public static NoticeResponse from(Notice notice) {
        Room room = notice.getRoom();
        return new NoticeResponse(
                notice.getId(),
                room != null ? room.getId() : null,
                room != null ? room.getLabel() : null,
                notice.getContent(),
                notice.getStartDate(),
                notice.getEndDate(),
                notice.getStartTime(),
                notice.getEndTime(),
                notice.getNoiseLevel()
        );
    }
}
