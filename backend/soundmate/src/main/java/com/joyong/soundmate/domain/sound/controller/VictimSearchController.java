package com.joyong.soundmate.domain.sound.controller;

import com.joyong.soundmate.domain.sound.dto.request.VictimSearchRequest;
import com.joyong.soundmate.domain.sound.dto.response.VictimSearchResponse;
import com.joyong.soundmate.domain.sound.service.VictimSearchService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sound")
@RequiredArgsConstructor
public class VictimSearchController {

    private final VictimSearchService victimSearchService;

    @PostMapping("/victim-search")
    public ResponseEntity<VictimSearchResponse> searchAggressor(
            @Valid @RequestBody VictimSearchRequest request
    ) {
        VictimSearchResponse response = victimSearchService.searchAggressor(request);
        return ResponseEntity.ok(response);
    }
}
