package com.joyong.soundmate.domain.sting.dto.response;

import java.time.LocalDateTime;

public record StingWarningResponse(
        Long managerReportId,
        Long stingId,
        Long managerId,
        Long victimRoomId,
        String victimRoomLabel,
        Long stingerRoomId,
        String noiseType,
        Long avgDb,
        Long maxDb,
        String status,
        LocalDateTime createdAt
) { }
