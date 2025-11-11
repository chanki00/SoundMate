package com.joyong.soundmate.domain.fcm.dto;


import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class FcmTokenDtos {

    @Schema(name = "FcmTokenRegisterRequest")
    public record RegisterRequest(
            @NotNull Long roomId,
            @NotBlank String token
    ) {}

    @Schema(name = "FcmTokenRotateRequest")
    public record RotateRequest(
            @NotNull Long roomId,
            @NotBlank String oldToken,
            @NotBlank String newToken
    ) {}

    @Schema(name = "FcmTokenDisableRequest")
    public record DisableRequest(
            @NotBlank String token
    ) {}

    @Schema(name = "FcmTokenResponse")
    public record Response(
            Long id,
            Long roomId,
            String token,
            boolean enabled
    ) {}
}