package com.joyong.soundmate.domain.room.controller;

import com.joyong.soundmate.domain.room.dto.request.DeviceRegisterRequest;
import com.joyong.soundmate.domain.room.dto.request.RegistrationTokenIssueRequest;
import com.joyong.soundmate.domain.room.dto.response.DeviceRegisterResponse;
import com.joyong.soundmate.domain.room.dto.response.RegistrationTokenIssueResponse;
import com.joyong.soundmate.domain.room.service.UserTokenService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/room/user-token")
@RequiredArgsConstructor
public class UserTokenController {

    private final UserTokenService userTokenService;

    @Operation(
            summary = "등록 코드 발급",
            description = "방에 대한 8자리 등록 코드를 발급합니다. 기존 미사용 코드가 유효할 경우 새로 발급되지 않습니다."
    )
    @ApiResponse(responseCode = "200", description = "등록 코드 발급 성공")
    @PostMapping("/issue")
    public RegistrationTokenIssueResponse issueRegistrationToken(
            @Valid @RequestBody RegistrationTokenIssueRequest request
    ) {
        return userTokenService.issueRegistrationToken(request);
    }

    @Operation(
            summary = "디바이스 등록",
            description = "프론트에서 입력한 8자리 등록 코드와 디바이스 토큰을 전달해 방에 기기를 등록합니다."
    )
    @ApiResponse(responseCode = "200", description = "디바이스 등록 성공")
    @PostMapping("/register")
    public DeviceRegisterResponse registerDevice(
            @Valid @RequestBody DeviceRegisterRequest request
    ) {
        return userTokenService.registerDevice(request);
    }
}
