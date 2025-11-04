package com.joyong.soundmate.domain.admin.dto.response;

import java.time.LocalDateTime;

public record AdminReportResponse(
        Long managerReportId,
        Long managerId,
        Long aptId,
        Long victimRoomId,
        String victimRoomLabel,
        Long stingId,
        Long stingerRoomId,
        Long avgDb,
        Long maxDb,
        String noiseType,
        String status,
        LocalDateTime createdAt
) { }
