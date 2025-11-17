package com.joyong.soundmate.domain.room.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

public record RegistrationTokenIssueRequest(
        @JsonProperty("room_number")
        @Schema(description = "등록 코드를 발급할 방 번호", example = "101-1")
        @NotBlank String roomNumber
) { }
