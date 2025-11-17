package com.joyong.soundmate.domain.sting.controller;

import com.joyong.soundmate.domain.sting.dto.request.NoiseRankingRequest;
import com.joyong.soundmate.domain.sting.dto.response.NoiseSourceCard;
import com.joyong.soundmate.domain.sting.service.NoiseRankingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "NoiseRanking", description = "소음 근원지 순위")
@RestController
@RequestMapping("/api/noise")
@RequiredArgsConstructor
public class NoiseRankingController {

    private final NoiseRankingService rankingService;

    @Operation(summary = "소음 근원지 순위", description = "거리·시간·유형·dB를 곱셈 가중치로 점수화해 상위 N개 반환")
    @GetMapping("/rank")
    public List<NoiseSourceCard> rank(@ModelAttribute NoiseRankingRequest req){
        return rankingService.rankByTodayTimeBand(
                req.myRoomId(),
                req.from(),
                req.to(),
                req.safeTopN()
        );
    }
}
