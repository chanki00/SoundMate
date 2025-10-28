package com.joyong.soundmate.domain.sound.dto.request;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

/** GPU 서버 연동 전: types 제외 */
public record SoundDataIngestRequest(
        @NotNull Long roomId,
        @NotNull LocalDateTime startedAt,
        @NotNull LocalDateTime endedAt,
        @NotNull Integer startDb,
        @NotNull Integer avgDb,
        @NotNull Integer peakDb
) {}
