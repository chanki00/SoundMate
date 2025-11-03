package com.joyong.soundmate.domain.report.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.joyong.soundmate.domain.report.dto.request.ReportGenerateRequest;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.GenerateAck;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyCompare;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyData;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyNoiseType;
import com.joyong.soundmate.domain.report.dto.response.ReportResponse.WeeklyStatus;
import com.joyong.soundmate.domain.report.entity.Report;
import com.joyong.soundmate.domain.report.enums.ReportStatus;
import com.joyong.soundmate.domain.report.repository.ReportRepository;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {

    private static final Logger log = LoggerFactory.getLogger(ReportServiceTest.class);
    private static final Long ROOM_ID = 123L;
    private static final LocalDate ANY_MONDAY = LocalDate.of(2024, 9, 2);
    private static final ObjectMapper mapper = new ObjectMapper();

    @Mock
    private ReportProjection projection;

    @Mock
    private ReportRepository reportRepository;

    private ReportService reportService;

    @BeforeEach
    void setUp() {
        reportService = new ReportService(projection, reportRepository);
    }

    @Test
    @DisplayName("주간 데이터 조회 시 aggregation 결과를 그대로 반환하고 주간 범위를 월요일 00시 기준으로 사용한다")
    void getWeeklyData_returnsAggregatedValues() {
        when(projection.weeklyAvgAndMax(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("weekly_avg", 57, "weekly_max", 92));
        when(projection.countSting(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 3));
        when(projection.countStung(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 2));

        WeeklyData weeklyData = reportService.getWeeklyData(ROOM_ID);
        log.info("WeeklyData => avgDb={}, maxDb={}, sting={}, stung={}",
                weeklyData.getWeeklyAvgDb(),
                weeklyData.getWeeklyMaxDb(),
                weeklyData.getStingCount(),
                weeklyData.getStungCount());

        assertThat(weeklyData.getWeeklyAvgDb()).isEqualTo(57);
        assertThat(weeklyData.getWeeklyMaxDb()).isEqualTo(92);
        assertThat(weeklyData.getStingCount()).isEqualTo(3);
        assertThat(weeklyData.getStungCount()).isEqualTo(2);

        ArgumentCaptor<LocalDateTime> fromCaptor = ArgumentCaptor.forClass(LocalDateTime.class);
        ArgumentCaptor<LocalDateTime> toCaptor = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(projection).weeklyAvgAndMax(eq(ROOM_ID), fromCaptor.capture(), toCaptor.capture());

        LocalDateTime capturedFrom = fromCaptor.getValue();
        LocalDateTime capturedTo = toCaptor.getValue();
        log.info("Captured range => from={}, to={}", capturedFrom, capturedTo);

        assertThat(capturedFrom.getDayOfWeek()).isEqualTo(DayOfWeek.MONDAY);
        assertThat(capturedFrom.toLocalTime()).isEqualTo(LocalTime.MIDNIGHT);
        assertThat(capturedTo).isEqualTo(capturedFrom.plusWeeks(1));
    }

    @Test
    @DisplayName("주간 상태는 평균 75 이상 또는 최대 100 이상이면 SEVERE를 반환한다")
    void getWeeklyStatus_returnsSevereWhenThresholdExceeded() {
        when(projection.weeklyAvgAndMax(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("weekly_avg", 80, "weekly_max", 105));
        when(projection.countSting(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 0));
        when(projection.countStung(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 0));

        WeeklyStatus weeklyStatus = reportService.getWeeklyStatus(ROOM_ID);
        log.info("WeeklyStatus => status={}, reason={}", weeklyStatus.getStatus(), weeklyStatus.getReason());

        assertThat(weeklyStatus.getStatus()).isEqualTo(WeeklyStatus.Status.SEVERE);
        assertThat(weeklyStatus.getReason()).contains("최대");
    }

    @Test
    @DisplayName("주간 비교는 granularity에 따라 데이터를 가공해 반환한다")
    void getWeeklyCompare_returnsTransformedSeries() {
        List<Map<String, Object>> week = createWeeklyDailyRows();

        when(projection.dailyCompare(eq(ROOM_ID), any(), any()))
                .thenReturn(week);

        WeeklyCompare compare = reportService.getWeeklyCompare(ROOM_ID, "DAY");
        log.info("WeeklyCompare => granularity={}, roomPoints={}, buildingPoints={}",
                compare.getGranularity(),
                compare.getHousehold().size(),
                compare.getBuilding().size());

        assertThat(compare.getGranularity()).isEqualTo("DAY");
        assertThat(compare.getHousehold()).hasSize(7);
        assertThat(compare.getBuilding()).hasSize(7);

        WeeklyCompare.Point monday = compare.getHousehold().get(0);
        WeeklyCompare.Point wednesday = compare.getHousehold().get(2);
        WeeklyCompare.Point fridayBuilding = compare.getBuilding().get(4);
        WeeklyCompare.Point sundayBuilding = compare.getBuilding().get(6);

        assertThat(monday.getBucket()).isEqualTo(ANY_MONDAY.toString());
        assertThat(monday.getAvgDb()).isEqualTo(61);
        assertThat(monday.getMaxDb()).isEqualTo(95);
        assertThat(wednesday.getAvgDb()).isNull();
        assertThat(fridayBuilding.getAvgDb()).isNull();
        assertThat(fridayBuilding.getMaxDb()).isEqualTo(93);
        assertThat(sundayBuilding.getBucket()).isEqualTo(ANY_MONDAY.plusDays(6).toString());
    }

    @Test
    @DisplayName("GMS 프록시가 성공 응답을 반환하면 한 줄 요약 값을 그대로 돌려준다")
    void getWeeklySummaryLine_callsGmsProxy() throws Exception {
        when(projection.weeklyAvgAndMax(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("weekly_avg", 63, "weekly_max", 91));
        when(projection.countSting(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 4));
        when(projection.countStung(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 6));

        try (MockWebServer server = new MockWebServer()) {
            server.enqueue(new MockResponse()
                    .addHeader("Content-Type", "application/json")
                    .setBody("""
                        {
                          "choices": [
                            {
                              "message": {
                                "content": "소리가 다소 시끄러운 한 주였습니다."
                              }
                            }
                          ]
                        }
                        """));
            server.start();

            ReflectionTestUtils.setField(reportService, "gmsUrl", server.url("/gms").toString());
            ReflectionTestUtils.setField(reportService, "gmsKey", "dummy-key");

            var summaryLine = reportService.getWeeklySummaryLine(ROOM_ID);
            log.info("WeeklySummaryLine => {}", summaryLine.getSummary());

            assertThat(summaryLine.getSummary()).isNotBlank();
            assertThat(summaryLine.getSummary().length()).isGreaterThan(0);

            RecordedRequest request = server.takeRequest();
            String requestBody = request.getBody().readUtf8();
            log.info("GMS request => method={}, path={}, headers={}, body={}",
                    request.getMethod(), request.getPath(), request.getHeaders(), requestBody);

            JsonNode root = mapper.readTree(requestBody);
            String userPrompt = root.path("messages").get(1).path("content").asText();
            log.info("GMS prompt => {}", userPrompt);

            assertThat(request.getMethod()).isEqualTo("POST");
            assertThat(request.getPath()).isEqualTo("/gms");
            assertThat(request.getHeader("Authorization")).isEqualTo("Bearer dummy-key");
            assertThat(requestBody)
                    .contains("\"model\":\"gpt-4o-mini\"")
                    .contains("주간 평균 dB: 63")
                    .contains("주간 최대 dB: 91")
                    .contains("이번주 내가 찌른 횟수: 4")
                    .contains("이번주 내가 찔린 횟수: 6");
        }
    }

    @Test
    @DisplayName("주간 소음 타입 Top3는 비율을 계산하여 반환한다")
    void getWeeklyNoiseTypeTop3_calculatesRatio() {
        when(projection.weeklyNoiseTypeTop3(eq(ROOM_ID), any(), any()))
                .thenReturn(List.of(
                        Map.of("label", "FOOTSTEP", "cnt", 4),
                        Map.of("label", "DROPPING", "cnt", 2)
                ));
        when(projection.weeklyNoiseTypeTotal(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("total", 8));

        WeeklyNoiseType noiseType = reportService.getWeeklyNoiseTypeTop3(ROOM_ID);
        noiseType.getTop3().forEach(item ->
                log.info("NoiseType => label={}, count={}, ratio={}", item.getLabel(), item.getCount(), item.getRatio()));

        assertThat(noiseType.getTotal()).isEqualTo(8);
        assertThat(noiseType.getTop3()).hasSize(2);
        assertThat(noiseType.getTop3().get(0).getRatio()).isEqualTo(0.5);
        assertThat(noiseType.getTop3().get(1).getRatio()).isEqualTo(0.25);
    }

    @Test
    @DisplayName("주간 리포트 생성 시 데이터를 저장하고 Ack를 반환한다")
    void generateWeeklyReport_persistsEntityAndReturnsAck() {
        when(projection.weeklyAvgAndMax(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("weekly_avg", 63, "weekly_max", 97));
        when(projection.countSting(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 5));
        when(projection.countStung(eq(ROOM_ID), any(), any()))
                .thenReturn(Map.of("c", 7));

        ArgumentCaptor<Report> reportCaptor = ArgumentCaptor.forClass(Report.class);
        when(reportRepository.save(any(Report.class)))
                .thenAnswer(invocation -> {
                    Report toSave = invocation.getArgument(0);
                    return Report.builder()
                            .id(42L)
                            .roomId(toSave.getRoomId())
                            .weeklyAvgDb(toSave.getWeeklyAvgDb())
                            .weeklyMaxDb(toSave.getWeeklyMaxDb())
                            .stingCount(toSave.getStingCount())
                            .stungCount(toSave.getStungCount())
                            .status(toSave.getStatus())
                            .read(toSave.getRead())
                            .build();
                });

        ReportGenerateRequest request = ReportGenerateRequest.builder()
                .roomId(ROOM_ID)
                .build();

        GenerateAck ack = reportService.generateWeeklyReport(request);
        log.info("GenerateAck => accepted={}, message={}, reportId={}",
                ack.isAccepted(), ack.getMessage(), ack.getReportId());

        verify(reportRepository, times(1)).save(reportCaptor.capture());
        Report stored = reportCaptor.getValue();
        log.info("Stored Report => roomId={}, avg={}, max={}, sting={}, stung={}, status={}, read={}",
                stored.getRoomId(),
                stored.getWeeklyAvgDb(),
                stored.getWeeklyMaxDb(),
                stored.getStingCount(),
                stored.getStungCount(),
                stored.getStatus(),
                stored.getRead());

        assertThat(ack.isAccepted()).isTrue();
        assertThat(ack.getReportId()).isEqualTo(42L);

        assertThat(stored.getRoomId()).isEqualTo(ROOM_ID);
        assertThat(stored.getWeeklyAvgDb()).isEqualTo(63);
        assertThat(stored.getWeeklyMaxDb()).isEqualTo(97);
        assertThat(stored.getStingCount()).isEqualTo(5);
        assertThat(stored.getStungCount()).isEqualTo(7);
        assertThat(stored.getStatus()).isEqualTo(ReportStatus.GENERATED);
        assertThat(stored.getRead()).isFalse();
    }

    @Test
    @DisplayName("리포트 생성 요청에 기간이 주어지면 해당 범위로 소음 데이터를 집계한다")
    void generateWeeklyReport_usesCustomRangeWhenProvided() {
        LocalDateTime from = LocalDateTime.of(2024, 8, 12, 0, 0);
        LocalDateTime to = from.plusWeeks(1);

        when(projection.weeklyAvgAndMax(eq(ROOM_ID), eq(from), eq(to)))
                .thenReturn(Map.of("weekly_avg", 55, "weekly_max", 90));
        when(projection.countSting(eq(ROOM_ID), eq(from), eq(to)))
                .thenReturn(Map.of("c", 1));
        when(projection.countStung(eq(ROOM_ID), eq(from), eq(to)))
                .thenReturn(Map.of("c", 2));
        when(reportRepository.save(any(Report.class)))
                .thenAnswer(invocation -> {
                    Report toSave = invocation.getArgument(0);
                    return Report.builder()
                            .id(100L)
                            .roomId(toSave.getRoomId())
                            .weeklyAvgDb(toSave.getWeeklyAvgDb())
                            .weeklyMaxDb(toSave.getWeeklyMaxDb())
                            .stingCount(toSave.getStingCount())
                            .stungCount(toSave.getStungCount())
                            .status(toSave.getStatus())
                            .read(toSave.getRead())
                            .build();
                });

        ReportGenerateRequest request = ReportGenerateRequest.builder()
                .roomId(ROOM_ID)
                .from(from)
                .to(to)
                .build();

        reportService.generateWeeklyReport(request);

        verify(projection).weeklyAvgAndMax(eq(ROOM_ID), eq(from), eq(to));
        verify(projection).countSting(eq(ROOM_ID), eq(from), eq(to));
        verify(projection).countStung(eq(ROOM_ID), eq(from), eq(to));
    }

    private List<Map<String, Object>> createWeeklyDailyRows() {
        return IntStream.range(0, 7)
                .mapToObj(i -> {
                    LocalDate date = ANY_MONDAY.plusDays(i);
                    Map<String, Object> row = new HashMap<>();
                    Integer hdAvg = i == 2 ? null : 61 + i;
                    Integer hdMax = i == 2 ? null : 95 + i;
                    Integer bdAvg = i == 4 ? null : 58 + i;
                    Integer bdMax = 89 + i;

                    row.put("bucket", date.toString());
                    row.put("hd_avg", hdAvg);
                    row.put("hd_max", hdMax);
                    row.put("bd_avg", bdAvg);
                    row.put("bd_max", bdMax);
                    return row;
                })
                .collect(Collectors.toList());
    }
}
