package com.joyong.soundmate.domain.alarm.dto;

import com.joyong.soundmate.domain.alarm.enums.AlarmType;

import java.time.LocalDateTime;

public record AlarmListItem(
        Long alarmId,
        AlarmType type,
        Long senderRoomId,
        String senderLabel,
        Long receiverRoomId,
        String receiverLabel,
        String body,
        boolean read,
        LocalDateTime createdAt,
        LocalDateTime sentAt,
        boolean unread
) {}