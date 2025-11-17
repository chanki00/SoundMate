package com.joyong.soundmate.domain.room.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

@Schema(description = "방 디바이스 등록 요청")
public record DeviceRegisterRequest(
        @Schema(description = "발급받은 8자리 등록 코드", example = "48291037")
        @NotBlank String registrationCode,

        @Schema(description = "푸시 발송에 사용할 실제 디바이스 토큰", example = "fcm-token-123")
        @NotBlank String deviceToken,

        @Schema(description = "디바이스 환경 정보")
        @NotNull DeviceRegisterRequest.DeviceInfo deviceInfo
) {

    @Schema(description = "디바이스 환경 정보")
    public record DeviceInfo(
            @Schema(description = "디바이스 OS", example = "android")
            @NotBlank String os,

            @Schema(description = "앱 버전", example = "1.3.0")
            @NotBlank String appVersion
    ) { }
}
