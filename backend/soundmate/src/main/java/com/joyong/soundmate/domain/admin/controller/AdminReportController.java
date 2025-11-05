package com.joyong.soundmate.domain.admin.controller;

import com.joyong.soundmate.domain.admin.dto.response.AdminReportResponse;
import com.joyong.soundmate.domain.admin.service.AdminReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "AdminReport", description = "관리자 신고 조회 API")
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminReportController {

    private final AdminReportService adminReportService;

    @Operation(summary = "신고 목록 조회", description = "관리자가 처리해야 할 경고/신고 목록을 조회합니다.")
    @GetMapping("/report")
    public ResponseEntity<List<AdminReportResponse>> listReports() {
        return ResponseEntity.ok(adminReportService.getReports());
    }
}
