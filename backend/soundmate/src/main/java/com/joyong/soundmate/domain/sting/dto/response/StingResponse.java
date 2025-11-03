package com.joyong.soundmate.domain.sting.dto.response;

import java.time.LocalDateTime;

public record StingResponse(
        Long id,
        Long victimRoomId,
        String victimRoomLabel,
        Long stingerRoomId,
        String stingerRoomLabel,
        Integer avgDb,
        Integer maxDb,
        String noiseType,
        String status,
        LocalDateTime createdAt
) {}
