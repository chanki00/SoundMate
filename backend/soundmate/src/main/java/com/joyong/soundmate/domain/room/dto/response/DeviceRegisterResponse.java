package com.joyong.soundmate.domain.room.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;

public record DeviceRegisterResponse(
        @JsonProperty("room_number")
        @Schema(description = "등록이 완료된 방 번호", example = "101-1")
        String roomNumber
) { }
