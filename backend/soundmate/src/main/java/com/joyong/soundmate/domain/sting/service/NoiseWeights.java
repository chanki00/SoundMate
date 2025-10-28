package com.joyong.soundmate.domain.sting.service;

import java.time.LocalTime;

final class NoiseWeights {
    private NoiseWeights() {}

    /** 거리(층/라인) 곱셈 가중치 */
    static double distanceWeight(int dFloor, int dStack) {
        int vf = Math.abs(dFloor);
        int hs = Math.abs(dStack);

        if (vf == 0 && hs == 1) return 0.90;         // 같은 층 옆집
        if (vf == 1 && hs == 0) return 1.00;         // 바로 위/아래
        if (vf == 1 && hs == 1) return 0.85;         // 대각선(한 층 + 옆)
        if (vf == 2 && hs == 0) return 0.80;         // 두 층 위/아래
        if (vf >= 3 || hs >= 3) return 0.50;         // 멀면 거의 안 들림
        // 그 외는 보수적으로
        return 0.80;
    }

    /** 시간대 곱셈 가중치 */
    static double timeWeight(LocalTime t) {
        if (t.isAfter(LocalTime.of(22,0)) || t.isBefore(LocalTime.of(6,0))) return 1.30; // 심야
        if (t.isBefore(LocalTime.of(8,0))) return 1.15;// 이른 아침
        if (t.isAfter(LocalTime.of(18,0))) return 1.10;  // 저녁
        return 1.00;  // 주간
    }
}
