package com.joyong.soundmate.domain.sting.dto.response;

import java.util.List;

public record NoiseSourceCard(
        int rank,
        Long roomId,
        long avgDb,
        long maxDb,
        List<NoiseChip> chips,   // "망치 70% · TV 23% ..." 같은 표시
        String note,             // "거리 및 데시벨 기준 정렬" 고정 문구 등
        double score             // 내부 검증용
) {}
