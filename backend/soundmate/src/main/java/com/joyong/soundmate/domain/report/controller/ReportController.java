package com.joyong.soundmate.domain.report.controller;

import com.joyong.soundmate.domain.report.dto.request.ReportGenerateRequest;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.GenerateAck;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyCompare;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyData;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyDailySummary;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyNoiseType;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyStatus;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklySummaryLine;
import com.joyong.soundmate.domain.report.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/report")
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;

    /**
     * 최대음, 주 평균, 찔린 횟수, 찌른 횟수
     * GET /api/report/weekly/data?roomId=...
     */
    @GetMapping("/weekly/data")
    public ResponseEntity<WeeklyData> weeklyData(@RequestParam Long roomId) {
        return ResponseEntity.ok(reportService.getWeeklyData(roomId));
    }

    /**
     * 이번주 소음 상태(양호/보통/심각)
     * GET /api/report/weekly/status?roomId=...
     */
    @GetMapping("/weekly/status")
    public ResponseEntity<WeeklyStatus> weeklyStatus(@RequestParam Long roomId) {
        return ResponseEntity.ok(reportService.getWeeklyStatus(roomId));
    }

    /**
     * 한줄 요약 (OpenAPI 기반)
     * GET /api/report/weekly/summary-line?roomId=...
     */
    @GetMapping("/weekly/summary-line")
    public ResponseEntity<WeeklySummaryLine> summaryLine(@RequestParam Long roomId) {
        return ResponseEntity.ok(reportService.getWeeklySummaryLine(roomId));
    }

    /**
     * 주간 평균 vs 건물 평균 비교 그래프 (time: HOUR|DAY)
     * GET /api/report/weekly/compare/{time}?roomId=...
     */
    @GetMapping("/weekly/compare/{time}")
    public ResponseEntity<WeeklyCompare> compare(@PathVariable String time,
                                                 @RequestParam Long roomId) {
        return ResponseEntity.ok(reportService.getWeeklyCompare(roomId, time));
    }

    /**
     * 주간 소음 종류 비율(Top3)
     * GET /api/report/weekly/noise-type?roomId=...
     */
    @GetMapping("/weekly/noise-type")
    public ResponseEntity<WeeklyNoiseType> noiseType(@RequestParam Long roomId) {
        return ResponseEntity.ok(reportService.getWeeklyNoiseTypeTop3(roomId));
    }

    /**
     * 요일별 최대 dB 요약 (내 세대 vs 다른 세대)
     * GET /api/report/weekly/maxdb?roomId=...
     */
    @GetMapping("/weekly/maxdb")
    public ResponseEntity<WeeklyDailySummary> weeklyMaxDb(@RequestParam Long roomId,
                                                          @RequestParam(defaultValue = "-1") int weeksAgo) {
        return ResponseEntity.ok(reportService.getWeeklyMaxDbDaily(roomId, weeksAgo));
    }

    /**
     * 요일별 평균 dB 요약 (내 세대 vs 다른 세대)
     * GET /api/report/weekly/avgdb?roomId=...
     */
    @GetMapping("/weekly/avgdb")
    public ResponseEntity<WeeklyDailySummary> weeklyAvgDb(@RequestParam Long roomId,
                                                          @RequestParam(defaultValue = "-1") int weeksAgo) {
        return ResponseEntity.ok(reportService.getWeeklyAvgDbDaily(roomId, weeksAgo));
    }

    /**
     * 요일별 소음 지속 시간(분) 요약 (내 세대 vs 다른 세대)
     * GET /api/report/weekly/duration?roomId=...
     */
    @GetMapping("/weekly/duration")
    public ResponseEntity<WeeklyDailySummary> weeklyDuration(@RequestParam Long roomId,
                                                             @RequestParam(defaultValue = "-1") int weeksAgo) {
        return ResponseEntity.ok(reportService.getWeeklyDurationDaily(roomId, weeksAgo));
    }

    /**
     * (선택) 리포트 저장 트리거
     * POST /api/report/weekly/generate
     */
    @PostMapping("/weekly/generate")
    public ResponseEntity<GenerateAck> generate(@RequestBody ReportGenerateRequest req) {
        return ResponseEntity.ok(reportService.generateWeeklyReport(req));
    }
}
