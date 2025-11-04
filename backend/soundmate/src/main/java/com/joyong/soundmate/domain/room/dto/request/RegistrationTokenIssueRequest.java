package com.joyong.soundmate.domain.room.dto.request;

import jakarta.validation.constraints.NotNull;

public record RegistrationTokenIssueRequest(
        // 등록 코드를 발급할 방 ID
        @NotNull Long roomId
) { }
