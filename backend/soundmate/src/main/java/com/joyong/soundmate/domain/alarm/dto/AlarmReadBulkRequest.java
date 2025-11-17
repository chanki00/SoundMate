package com.joyong.soundmate.domain.alarm.dto;

import java.util.List;

public record AlarmReadBulkRequest(Long myRoomId, List<Long> alarmIds) {}