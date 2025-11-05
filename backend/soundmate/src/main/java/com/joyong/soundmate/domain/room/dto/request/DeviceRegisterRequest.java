package com.joyong.soundmate.domain.room.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record DeviceRegisterRequest(
        // 발급받은 8자리 등록 코드
        @NotBlank String registrationCode,
        // FCM 등 푸시 발송에 사용할 실제 디바이스 토큰
        @NotBlank String deviceToken,
        @NotNull DeviceRegisterRequest.DeviceInfo deviceInfo
) {

    public record DeviceInfo(
            @NotBlank String os,
            @NotBlank String appVersion
    ) { }
}
