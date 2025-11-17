package com.joyong.soundmate.domain.report.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.joyong.soundmate.domain.report.dto.request.ReportGenerateRequest;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.*;
import com.joyong.soundmate.domain.report.entity.Report;
import com.joyong.soundmate.domain.report.enums.ReportStatus;
import com.joyong.soundmate.domain.report.repository.ReportRepository;
import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.time.*;
import java.util.*;
import java.util.function.LongUnaryOperator;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final ReportProjection projection;
    private final ReportRepository reportRepository;

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final String OTHERS_KEY = "다른세대";

    @Value("${gms.openai.url:https://gms.ssafy.io/gmsapi/}")
    private String gmsUrl;

    @Value("${gms.openai.key:}")
    private String gmsKey;

    @Value("${report.weekly.duration-slot-minutes:1}")
    private double durationSlotMinutes; // minutes represented by one sound sample (supports decimals)

    /** 이번 주(월 00:00 ~ 다음주 월 00:00) */
    private LocalDateTime[] weekRangeNow() {
        return weekRangeWithOffset(0);
    }

    /** 직전 주(저번주 월 00:00 ~ 이번주 월 00:00) */
    private LocalDateTime[] weekRangeLastWeek() {
        return weekRangeWithOffset(-1);
    }

    private LocalDateTime[] weekRangeWithOffset(int weekOffset) {
        LocalDate today = LocalDate.now(KST);
        LocalDate monday = today.with(DayOfWeek.MONDAY).plusWeeks(weekOffset);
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
        var range = weekRangeLastWeek();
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
        return WeeklyStatus.builder()
                .status(status)
                .reason(reason)
                .weeklyMaxDb(d.getWeeklyMaxDb())
                .weeklyAvgDb(d.getWeeklyAvgDb())
                .stingCount(d.getStingCount())
                .stungCount(d.getStungCount())
                .build();
    }

    public WeeklySummaryLine getWeeklySummaryLine(Long roomId) {
        WeeklyData data = getWeeklyData(roomId);
        LocalDateTime[] range = weekRangeLastWeek();

        Map<String,Object> othersAvgMap = projection.weeklyOthersAvg(roomId, range[0], range[1]);
        Long othersAvgRaw = othersAvgMap == null ? null : readNullableNumber(othersAvgMap.get("weekly_avg"));
        boolean hasComparison = othersAvgRaw != null;
        long othersAvgDb = hasComparison ? othersAvgRaw : 0L;
        long diffDb = hasComparison ? Math.abs(data.getWeeklyAvgDb() - othersAvgDb) : 0L;
        String comparisonWord = !hasComparison
                ? ""
                : (data.getWeeklyAvgDb() >= othersAvgDb ? "높았습니다" : "낮았습니다");

        WeeklyNoiseType noiseType = getWeeklyNoiseTypeTop3(roomId);
        String mainNoise = (noiseType != null && noiseType.getTop3() != null && !noiseType.getTop3().isEmpty())
                ? noiseType.getTop3().get(0).getLabel()
                : null;
        SoundLabel mainNoiseLabel = null;
        String mainNoiseTimeDescription = null;
        if (mainNoise != null && !mainNoise.isBlank()) {
            try {
                mainNoiseLabel = SoundLabel.fromValue(mainNoise);
            } catch (IllegalArgumentException ignored) {
                mainNoiseLabel = null;
            }
            if (mainNoiseLabel != null) {
                Map<String,Object> peakHour = projection.weeklyNoiseTypePeakHour(roomId, range[0], range[1], mainNoiseLabel.name());
                Long hourValue = peakHour == null ? null : readNullableNumber(peakHour.get("hour"));
                mainNoiseTimeDescription = describeHourBucket(hourValue);
            }
        }

        StringBuilder prompt = new StringBuilder("""
            다음 '저번주' 데이터를 바탕으로 주민에게 보여줄 '한 줄 요약'을 한국어로 공손하고 중립적으로 1문장(최대 100자)으로 작성해줘.
            - 저번주 주간 평균 dB: %d
            - 저번주 주간 최대 dB: %d
            - 저번주 내가 찌른 횟수: %d
            - 저번주 내가 찔린 횟수: %d
            위 항목들이 모두 문장에 명시적으로 언급되도록 해줘.
            """.formatted(data.getWeeklyAvgDb(), data.getWeeklyMaxDb(), data.getStingCount(), data.getStungCount()));

        if (hasComparison) {
            prompt.append("""
                - 같은 아파트 다른 동 '저번주' 주간 평균 dB: %d
                - 저번주 내 세대 주간 평균 dB는 다른 동보다 %d dB %s
                위 비교 정보를 활용해 '저번주 내 평균 %d dB, 다른 동 %d dB로 %d dB %s'라는 취지의 수치 비교를 자연스럽게 1회 포함하고,
                '다른 동보다 %d dB %s'라는 표현을 정확히 1회 넣어줘.
                """.formatted(othersAvgDb, diffDb, comparisonWord, data.getWeeklyAvgDb(), othersAvgDb, diffDb, comparisonWord, diffDb, comparisonWord));
        } else {
            prompt.append("같은 아파트 다른 동 데이터가 없으면 비교 문장을 만들지 말아줘.\n");
        }

        if (mainNoise != null && !mainNoise.isBlank()) {
            if (mainNoiseTimeDescription != null) {
                prompt.append("""
                    - 저번주 주요 소음 유형: %s
                    - 저번주 주요 소음이 가장 많이 발생한 시간대: %s
                    위 시간대를 정확히 언급하고, 소음을 발생시킨 주민(가해자)이 그 시간대에 소음을 줄이기 위해 실천해야 할 구체적 행동이나 도구를 명령형("~해주세요")으로 1회 제시해줘.
                    '조심하세요' 같은 추상 표현은 금지하고, 반드시 행동/도구가 포함되어야 해.
                    """.formatted(mainNoise, mainNoiseTimeDescription));
            } else {
                prompt.append("""
                    - 저번주 주요 소음 유형: %s
                    저번주 주요 소음을 자연스럽게 1회 언급하고 '주요 소음'이라는 표현을 포함해줘.
                    소음을 발생시킨 주민(가해자)이 지켜야 할 행동을 제안하되,
                    주로 문제가 될 시간대를 추정해 명시하고
                    그 시간대에 맞춰 소음을 줄일 수 있는 구체적 실천법이나 도구를 명령형("~해주세요")으로 1회 제시해줘.
                    '조심하세요'처럼 추상적인 표현은 금지하고, 반드시 행동을 제시해줘.
                    """.formatted(mainNoise));
            }
        } else {
            prompt.append("소음 유형 정보가 없으면 관련 문장을 생략해줘.\n");
        }

        prompt.append("모든 조건을 한 문장(100자 이내)에 담고, 해결책이 포함되면 비교/주요 소음/솔루션이 자연스럽게 이어지게 작성해.\n");
        prompt.append("문장 끝에는 마침표 하나만 사용하고 다른 특수문자는 넣지 마.\n");

        String summary = callGmsOpenAi(prompt.toString());

        return WeeklySummaryLine.builder().summary(summary).build();
    }

    public WeeklyCompare getWeeklyCompare(Long roomId, String time) {
        var range = weekRangeLastWeek();
        boolean hourly = "HOUR".equalsIgnoreCase(time);
        List<Map<String,Object>> rows = hourly
                ? projection.hourlyCompare(roomId, range[0], range[1])
                : projection.dailyCompare(roomId, range[0], range[1]);

        List<WeeklyCompare.Point> hh = new ArrayList<>();
        List<WeeklyCompare.Point> bd = new ArrayList<>();
        for (var r : rows) {
            String bucket = (String) r.get("bucket");
            Long hdAvg = r.get("hd_avg") == null ? null : ((Number) r.get("hd_avg")).longValue();
            Long hdMax = r.get("hd_max") == null ? null : ((Number) r.get("hd_max")).longValue();
            Long bdAvg = r.get("bd_avg") == null ? null : ((Number) r.get("bd_avg")).longValue();
            Long bdMax = r.get("bd_max") == null ? null : ((Number) r.get("bd_max")).longValue();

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
        var range = weekRangeLastWeek();
        List<Map<String,Object>> top3 = projection.weeklyNoiseTypeTop3(roomId, range[0], range[1]);
        long total = ((Number) projection.weeklyNoiseTypeTotal(roomId, range[0], range[1]).getOrDefault("total", 0)).longValue();

        List<WeeklyNoiseType.Item> items = new ArrayList<>();
        for (var r : top3) {
            String label = r.get("label") == null ? "UNKNOWN" : localizeSoundLabel(r.get("label").toString());
            long cnt = ((Number) r.getOrDefault("cnt", 0)).longValue();
            double ratio = total == 0 ? 0.0 : (double) cnt / (double) total;
            items.add(WeeklyNoiseType.Item.builder().label(label).count(cnt).ratio(ratio).build());
        }

        return WeeklyNoiseType.builder().top3(items).total(total).build();
    }

    public WeeklyDailySummary getWeeklyMaxDbDaily(Long roomId) {
        return getWeeklyMaxDbDaily(roomId, -1);
    }

    public WeeklyDailySummary getWeeklyMaxDbDaily(Long roomId, int weeksAgo) {
        var range = weekRangeWithOffset(weeksAgo);
        List<Map<String,Object>> rows = projection.weeklyDailyMaxDb(roomId, range[0], range[1]);
        return buildDailySummary(roomId, rows, LongUnaryOperator.identity());
    }

    public WeeklyDailySummary getWeeklyAvgDbDaily(Long roomId) {
        return getWeeklyAvgDbDaily(roomId, -1);
    }

    public WeeklyDailySummary getWeeklyAvgDbDaily(Long roomId, int weeksAgo) {
        var range = weekRangeWithOffset(weeksAgo);
        List<Map<String,Object>> rows = projection.weeklyDailyAvgDb(roomId, range[0], range[1]);
        return buildDailySummary(roomId, rows, LongUnaryOperator.identity());
    }

    public WeeklyDailySummary getWeeklyDurationDaily(Long roomId) {
        return getWeeklyDurationDaily(roomId, -1);
    }

    public WeeklyDailySummary getWeeklyDurationDaily(Long roomId, int weeksAgo) {
        var range = weekRangeWithOffset(weeksAgo);
        List<Map<String,Object>> rows = projection.weeklyDailyDurationCount(roomId, range[0], range[1]);
        double slotMinutes = durationSlotMinutes > 0 ? durationSlotMinutes : 1d;
        LongUnaryOperator toMinutes = value -> Math.round(value * slotMinutes);
        return buildDailySummary(roomId, rows, toMinutes);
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
                        // .periodStart(range[0])
                        // .periodEnd(range[1])
                        .build()
        );
        return GenerateAck.builder().accepted(true).message("OK").reportId(saved.getId()).build();
    }

    private WeeklyDailySummary buildDailySummary(Long roomId,
                                                 List<Map<String,Object>> rows,
                                                 LongUnaryOperator transformer) {
        Map<String, Long> household = new LinkedHashMap<>();
        Map<String, Long> others = new LinkedHashMap<>();

        for (var row : rows) {
            Object bucketRaw = row.get("bucket");
            if (bucketRaw == null) {
                continue;
            }
            String bucket = bucketRaw.toString();
            long hh = transformer.applyAsLong(readNumber(row.get("household")));
            long ot = transformer.applyAsLong(readNumber(row.get("others")));
            household.put(bucket, hh);
            others.put(bucket, ot);
        }

        Map<String, Map<String, Long>> data = new LinkedHashMap<>();
        data.put(String.valueOf(roomId), household);
        data.put(OTHERS_KEY, others);

        return WeeklyDailySummary.builder().data(data).build();
    }

    private String localizeSoundLabel(String rawLabel) {
        if (rawLabel == null || rawLabel.isBlank()) {
            return "UNKNOWN";
        }
        try {
            return SoundLabel.fromValue(rawLabel).getDescription();
        } catch (IllegalArgumentException e) {
            return rawLabel;
        }
    }

    private String describeHourBucket(Long hour) {
        if (hour == null) {
            return null;
        }
        int h24 = Math.floorMod(hour.intValue(), 24);
        int h12 = h24 % 12;
        if (h12 == 0) {
            h12 = 12;
        }
        if (h24 >= 22) {
            return "밤 " + h12 + "시 이후";
        } else if (h24 >= 18) {
            return "저녁 " + h12 + "시 전후";
        } else if (h24 >= 12) {
            return "낮 " + h12 + "시 전후";
        } else if (h24 >= 6) {
            return "아침 " + h12 + "시 전후";
        } else {
            return "새벽 " + h12 + "시 전후";
        }
    }

    private long readNumber(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        return 0L;
    }

    private Long readNullableNumber(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        return null;
    }

    /** GMS 프록시(OpenAI) 호출 */
    private String callGmsOpenAi(String userContent) {
        try {
            RestTemplate rt = createRestTemplate();

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setAccept(List.of(MediaType.APPLICATION_JSON));
            headers.setBearerAuth(gmsKey);
            headers.add(HttpHeaders.USER_AGENT, "curl/8.0");
            headers.add(HttpHeaders.CONNECTION, "close");

            Map<String, Object> body = Map.of(
                    "model", "gpt-4.1",
                    "messages", List.of(
                            Map.of("role", "developer", "content", "Answer in Korean"),
                            Map.of("role", "user", "content", userContent)
                    )
            );

            ObjectMapper om = new ObjectMapper();
            String payload = om.writeValueAsString(body);

            HttpEntity<String> entity = new HttpEntity<>(payload, headers);

            String endpoint = ensureTrailingSlash(gmsUrl) + "api.openai.com/v1/chat/completions";

            ResponseEntity<String> resp = rt.postForEntity(endpoint, entity, String.class);

            Map<?, ?> respMap = om.readValue(resp.getBody(), Map.class);
            List<?> choices = (List<?>) respMap.get("choices");
            if (choices == null || choices.isEmpty()) {
                return "요약 생성에 실패했습니다.";
            }
            Map<?, ?> first = (Map<?, ?>) choices.get(0);
            Map<?, ?> msg = (Map<?, ?>) first.get("message");
            Object content = msg == null ? null : msg.get("content");
            String summary = content == null ? "요약 생성에 실패했습니다." : content.toString().trim();
            return summary;

        } catch (HttpStatusCodeException e) {
            return "요약 생성에 실패했습니다.";
        } catch (Exception e) {
            return "요약 생성에 실패했습니다.";
        }
    }

    private RestTemplate createRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setOutputStreaming(false); // Content-Length 강제(Chunked 회피)
        return new RestTemplate(factory);
    }

    private String ensureTrailingSlash(String base) {
        return base.endsWith("/") ? base : base + "/";
    }
}
