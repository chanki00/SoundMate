package com.joyong.soundmate.domain.sting.dto.response;

import java.time.LocalDateTime;

public record StingResponse(
        Long id,
        Long victimRoomId,
        String victimRoomLabel,
        Long stingerRoomId,
        String stingerRoomLabel,
        Long avgDb,
        Long maxDb,
        String noiseType,
        String status,
        LocalDateTime createdAt
) {}
