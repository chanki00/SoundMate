package com.joyong.soundmate.domain.sting.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "소음 순위 요청 DTO")
public record NoiseRankingRequest(

        @Schema(description = "우리집 roomId", example = "202")
        Long myRoomId,

        @Schema(description = "조회 시작 시각 (HH:mm 형식)", example = "22:00")
        String from,

        @Schema(description = "조회 종료 시각 (HH:mm 형식)", example = "06:00")
        String to,

        @Schema(description = "조회 개수", example = "10")
        Integer topN
) {
    public int safeTopN() {
        return topN == null ? 10 : topN;
    }
}
