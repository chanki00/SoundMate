package com.joyong.soundmate.domain.room.controller;

import com.joyong.soundmate.domain.room.dto.request.DeviceRegisterRequest;
import com.joyong.soundmate.domain.room.dto.request.RegistrationTokenIssueRequest;
import com.joyong.soundmate.domain.room.dto.response.RegistrationTokenIssueResponse;
import com.joyong.soundmate.domain.room.service.UserTokenService;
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

    @PostMapping("/issue")
    public RegistrationTokenIssueResponse issueRegistrationToken(
            @Valid @RequestBody RegistrationTokenIssueRequest request
    ) {
        return userTokenService.issueRegistrationToken(request);
    }

    @PostMapping("/register")
    public void registerDevice(
            @Valid @RequestBody DeviceRegisterRequest request
    ) {
        userTokenService.registerDevice(request);
    }
}
