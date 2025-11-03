package com.joyong.soundmate.domain.report.service;

import com.joyong.soundmate.domain.report.dto.request.ReportGenerateRequest;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.*;
import com.joyong.soundmate.domain.report.entity.Report;
import com.joyong.soundmate.domain.report.enums.ReportStatus;
import com.joyong.soundmate.domain.report.repository.ReportRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.*;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final ReportProjection projection;
    private final ReportRepository reportRepository;

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    @Value("${gms.openai.url:https://gms.ssafy.io/gmsapi/api.openai.com/v1/chat/completions}")
    private String gmsUrl;

    @Value("${gms.openai.key:}")
    private String gmsKey;

    /** 이번 주(월 00:00 ~ 다음주 월 00:00) */
    private LocalDateTime[] weekRangeNow() {
        LocalDate today = LocalDate.now(KST);
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        LocalDateTime from = monday.atStartOfDay();
        LocalDateTime to = from.plusWeeks(1);
        return new LocalDateTime[]{from, to};
    }

    private LocalDateTime[] resolveRange(LocalDateTime from, LocalDateTime to) {
        if (from != null && to != null) {
            return new LocalDateTime[]{from, to};
        }
        return weekRangeNow();
    }

    public WeeklyData getWeeklyData(Long roomId) {
        var range = weekRangeNow();
        return getWeeklyData(roomId, range[0], range[1]);
    }

    public WeeklyData getWeeklyData(Long roomId, LocalDateTime from, LocalDateTime to) {
        Map<String,Object> a = projection.weeklyAvgAndMax(roomId, from, to);
        long weeklyAvg = ((Number)a.getOrDefault("weekly_avg", 0)).longValue();
        long weeklyMax = ((Number)a.getOrDefault("weekly_max", 0)).longValue();

        long sting = ((Number)projection.countSting(roomId, from, to).getOrDefault("c", 0)).longValue();
        long stung = ((Number)projection.countStung(roomId, from, to).getOrDefault("c", 0)).longValue();

        return WeeklyData.builder()
                .weeklyAvgDb(weeklyAvg)
                .weeklyMaxDb(weeklyMax)
                .stingCount(sting)
                .stungCount(stung)
                .build();
    }

    public WeeklyStatus getWeeklyStatus(Long roomId) {
        WeeklyData d = getWeeklyData(roomId);
        WeeklyStatus.Status status;
        String reason;
        if (d.getWeeklyAvgDb() < 60 && d.getWeeklyMaxDb() < 85) {
            status = WeeklyStatus.Status.GOOD;   reason = "평균<60dB & 최대<85dB";
        } else if (d.getWeeklyAvgDb() < 75 && d.getWeeklyMaxDb() < 100) {
            status = WeeklyStatus.Status.NORMAL; reason = "평균<75dB & 최대<100dB";
        } else {
            status = WeeklyStatus.Status.SEVERE; reason = "평균≥75dB 또는 최대≥100dB";
        }
        return WeeklyStatus.builder().status(status).reason(reason).build();
    }

    public WeeklySummaryLine getWeeklySummaryLine(Long roomId) {
        WeeklyData d = getWeeklyData(roomId);
        String prompt = """
            다음 데이터를 바탕으로 주민에게 보여줄 '한 줄 요약'을 한국어로 공손하고 중립적으로 1문장(최대 60자)으로 작성해줘.
            - 주간 평균 dB: %d
            - 주간 최대 dB: %d
            - 이번주 내가 찌른 횟수: %d
            - 이번주 내가 찔린 횟수: %d
            문장 끝에 마침표는 하나만 사용.
            """.formatted(d.getWeeklyAvgDb(), d.getWeeklyMaxDb(), d.getStingCount(), d.getStungCount());
        String summary = callGmsOpenAi(prompt);
        return WeeklySummaryLine.builder().summary(summary).build();
    }

    public WeeklyCompare getWeeklyCompare(Long roomId, String time) {
        var range = weekRangeNow();
        boolean hourly = "HOUR".equalsIgnoreCase(time);
        List<Map<String,Object>> rows = hourly
                ? projection.hourlyCompare(roomId, range[0], range[1])
                : projection.dailyCompare(roomId, range[0], range[1]);

        List<WeeklyCompare.Point> hh = new ArrayList<>();
        List<WeeklyCompare.Point> bd = new ArrayList<>();
        for (var r : rows) {
            String bucket = (String) r.get("bucket");
            Integer hdAvg = r.get("hd_avg") == null ? null : ((Number)r.get("hd_avg")).intValue();
            Integer hdMax = r.get("hd_max") == null ? null : ((Number)r.get("hd_max")).intValue();
            Integer bdAvg = r.get("bd_avg") == null ? null : ((Number)r.get("bd_avg")).intValue();
            Integer bdMax = r.get("bd_max") == null ? null : ((Number)r.get("bd_max")).intValue();

            hh.add(WeeklyCompare.Point.builder().bucket(bucket).avgDb(hdAvg).maxDb(hdMax).build());
            bd.add(WeeklyCompare.Point.builder().bucket(bucket).avgDb(bdAvg).maxDb(bdMax).build());
        }

        return WeeklyCompare.builder()
                .granularity(hourly ? "HOUR" : "DAY")
                .household(hh)
                .building(bd)
                .build();
    }

    public WeeklyNoiseType getWeeklyNoiseTypeTop3(Long roomId) {
        var range = weekRangeNow();
        List<Map<String,Object>> top3 = projection.weeklyNoiseTypeTop3(roomId, range[0], range[1]);
        long total = ((Number) projection.weeklyNoiseTypeTotal(roomId, range[0], range[1]).getOrDefault("total", 0)).longValue();

        List<WeeklyNoiseType.Item> items = new ArrayList<>();
        for (var r : top3) {
            String label = r.get("label") == null ? "UNKNOWN" : r.get("label").toString();
            long cnt = ((Number) r.getOrDefault("cnt", 0)).longValue();
            double ratio = total == 0 ? 0.0 : (double) cnt / (double) total;
            items.add(WeeklyNoiseType.Item.builder().label(label).count(cnt).ratio(ratio).build());
        }

        return WeeklyNoiseType.builder().top3(items).total(total).build();
    }

    public GenerateAck generateWeeklyReport(ReportGenerateRequest req) {
        LocalDateTime[] range = resolveRange(req.getFrom(), req.getTo());
        WeeklyData data = getWeeklyData(req.getRoomId(), range[0], range[1]);
        Report saved = reportRepository.save(
                Report.builder()
                        .roomId(req.getRoomId())
                        .weeklyAvgDb(data.getWeeklyAvgDb())
                        .weeklyMaxDb(data.getWeeklyMaxDb())
                        .stungCount(data.getStungCount())
                        .stingCount(data.getStingCount())
                        .status(ReportStatus.GENERATED)
                        .read(Boolean.FALSE)
//                        .periodStart(range[0])
//                        .periodEnd(range[1])
                        .build()
        );
        return GenerateAck.builder().accepted(true).message("OK").reportId(saved.getId()).build();
    }

    /** GMS 프록시(OpenAI) 호출 */
    private String callGmsOpenAi(String userContent) {
        try {
            RestTemplate rt = new RestTemplate();
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(gmsKey);

            Map<String, Object> body = Map.of(
                    "model", "gpt-4o-mini",
                    "messages", List.of(
                            Map.of("role", "developer", "content", "You are a helpful assistant. Return a single concise Korean sentence."),
                            Map.of("role", "user", "content", userContent)
                    )
            );
            HttpEntity<Map<String,Object>> entity = new HttpEntity<>(body, headers);
            ResponseEntity<Map> resp = rt.postForEntity(gmsUrl, entity, Map.class);

            List choices = (List) Objects.requireNonNull(resp.getBody()).get("choices");
            Map first = (Map) choices.get(0);
            Map msg = (Map) first.get("message");
            Object content = msg.get("content");
            return content == null ? "요약 생성에 실패했습니다." : content.toString().trim();
        } catch (Exception e) {
            return "요약 생성에 실패했습니다.";
        }
    }
}
