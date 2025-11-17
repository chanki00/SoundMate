package com.joyong.soundmate.domain.room.dto.response;

import java.time.LocalDateTime;

public record RegistrationTokenIssueResponse(
        // 앱에서 입력할 일회용 등록 코드
        String registrationCode,
        // 코드 만료 시각(기본 3분)
        LocalDateTime expiresAt
) { }
