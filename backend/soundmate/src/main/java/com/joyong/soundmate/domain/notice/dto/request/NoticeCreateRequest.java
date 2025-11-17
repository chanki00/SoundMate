package com.joyong.soundmate.domain.notice.dto.request;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;
import com.joyong.soundmate.domain.notice.enums.NoiseLevel;

public record NoticeCreateRequest(
        @NotNull
        Long roomId,
        @NotBlank
        @Size(max = 2000)
        String content,
        @NotNull
        @JsonFormat(pattern = "yyyy-MM-dd")
        LocalDate startDate,
        @NotNull
        @JsonFormat(pattern = "yyyy-MM-dd")
        LocalDate endDate,
        @NotNull
        @JsonFormat(pattern = "HH:mm")
        LocalTime startTime,
        @NotNull
        @JsonFormat(pattern = "HH:mm")
        LocalTime endTime,
        NoiseLevel noiseLevel
) { }
