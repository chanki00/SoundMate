package com.joyong.soundmate.domain.sound.dto.response;

import java.time.LocalDateTime;
import java.util.List;

public record NoiseEventResponse(
        Long soundDataId,
        Long roomId,
        LocalDateTime startedAt,
        LocalDateTime endedAt,
        Integer startDb,
        Integer avgDb,
        Integer maxDb,
        List<NoiseEventTypeResponse> types
) {}
