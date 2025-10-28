package com.joyong.soundmate.domain.report.dto.request;

import lombok.*;

import java.time.LocalDateTime;

/** 주간(또는 임의 기간) 리포트 생성 트리거용 DTO */
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ReportGenerateRequest {
    private Long roomId;
    private LocalDateTime from; // null이면 이번주 시작
    private LocalDateTime to;   // null이면 다음주 시작(끝)
}
