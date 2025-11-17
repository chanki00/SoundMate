package com.joyong.soundmate.domain.report.dto.response;

import lombok.*;

import java.util.List;
import java.util.Map;

public class ReportResponse {

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class WeeklyData {
        private long weeklyAvgDb;  // 주 평균 dB
        private long weeklyMaxDb;  // 주 최대 dB
        private long stungCount;  // 찔린 횟수
        private long stingCount;  // 찌른 횟수
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class WeeklyStatus {
        public enum Status { GOOD, NORMAL, SEVERE }
        private Status status;
        private String reason;
        private long weeklyMaxDb;
        private long weeklyAvgDb;
        private long stingCount;
        private long stungCount;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class WeeklySummaryLine {
        private String summary; // 한 줄 요약
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class WeeklyCompare {

        @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
        public static class Point {
            private String bucket; // "YYYY-MM-DD HH:00" or "YYYY-MM-DD"
            private Long avgDb; // 구간 평균
            private Long maxDb; // 구간 최대
        }

        private String granularity;       // HOUR | DAY
        private List<Point> household;    // 내 세대 시계열
        private List<Point> building;     // 건물 평균 시계열
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class WeeklyNoiseType {

        @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
        public static class Item {
            private String label;
            private double ratio;
            private long count;
        }

        private List<Item> top3;
        private long total;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class WeeklyDailySummary {
        /**
         * Key order matters for the consumer: first entry is the requested roomId, second is "다른세대".
         * Each inner map uses YYYY-MM-DD as key and metric value as Long.
         */
        private Map<String, Map<String, Long>> data;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class GenerateAck {
        private boolean accepted;
        private String message;
        private Long reportId; // 저장형일 경우
    }
}
