// domain/fcm/controller/FcmTokenController.java
package com.joyong.soundmate.domain.fcm.controller;

import com.joyong.soundmate.domain.fcm.dto.FcmTokenDtos.*;
import com.joyong.soundmate.domain.fcm.service.FcmTokenService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;

@Tag(name = "FCM Token", description = "디바이스 FCM 토큰 관리 API")
@RestController
@RequestMapping("/api/fcm/tokens")
@RequiredArgsConstructor
public class FcmTokenController {

    private final FcmTokenService service;

    @Operation(summary = "FCM 토큰 등록/활성화(멱등)", description = "이미 존재하는 토큰이면 enabled=true로 전환, 없으면 생성")
    @PostMapping
    public ResponseEntity<Response> register(@Valid @RequestBody RegisterRequest req) {
        Response res = service.registerOrEnable(req);
        return ResponseEntity.created(URI.create("/api/fcm/tokens/" + res.id())).body(res);
    }

    @Operation(summary = "FCM 토큰 회전(rotate)", description = "oldToken → newToken. newToken이 이미 있으면 그걸 활성화하고 oldToken은 비활성화")
    @PostMapping("/rotate")
    public ResponseEntity<Response> rotate(@Valid @RequestBody RotateRequest req) {
        Response res = service.rotate(req);
        return ResponseEntity.ok(res);
    }

    @Operation(summary = "FCM 토큰 비활성화", description = "해당 토큰 enabled=false")
    @PostMapping("/disable")
    public ResponseEntity<Void> disable(@Valid @RequestBody DisableRequest req) {
        service.disable(req);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "룸별 활성 토큰 조회", description = "해당 roomId의 enabled=true 토큰 문자열 리스트 반환")
    @GetMapping
    public ResponseEntity<List<String>> list(
            @Parameter(description = "Room ID") @RequestParam Long roomId
    ) {
        return ResponseEntity.ok(service.listEnabledTokens(roomId));
    }
}
