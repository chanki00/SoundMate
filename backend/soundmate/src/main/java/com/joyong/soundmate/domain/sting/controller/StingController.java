package com.joyong.soundmate.domain.sting.controller;

import com.joyong.soundmate.domain.sting.dto.request.StingCreateRequest;
import com.joyong.soundmate.domain.sting.dto.request.StingWarningRequest;
import com.joyong.soundmate.domain.sting.dto.response.StingResponse;
import com.joyong.soundmate.domain.sting.dto.response.StingWarningResponse;
import com.joyong.soundmate.domain.sting.entity.Sting;
import com.joyong.soundmate.domain.sting.service.StingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "NoiseSting", description = "찌르기 등록 API")
@RestController
@RequestMapping({"/api/noise", "/api/sting"})
@RequiredArgsConstructor
public class StingController {

    private final StingService stingService;

    @Operation(summary = "여러 소음 근원지 찌르기", description = "배열 형태로 여러 세대를 한 번에 찌릅니다")
    @PostMapping("/sting")
    public List<StingResponse> createAll(@RequestBody List<StingCreateRequest> requests) {
        return stingService.createAll(requests);
    }

    @Operation(summary = "경고 스팅 생성", description = "status가 WARNING인 찌르기를 생성하고 관리자 신고 목록에 추가합니다.")
    @PostMapping("/warning")
    public StingWarningResponse createWarning(@RequestBody StingWarningRequest request) {
        return stingService.createWarning(request);
    }
}
