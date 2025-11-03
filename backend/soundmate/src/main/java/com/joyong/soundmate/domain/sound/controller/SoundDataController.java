package com.joyong.soundmate.domain.sound.controller;

import com.joyong.soundmate.domain.sound.dto.request.SoundDataIngestRequest;
import com.joyong.soundmate.domain.sound.dto.response.SoundDataResponse;
import com.joyong.soundmate.domain.sound.service.SoundIngestionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sound")
@RequiredArgsConstructor
public class SoundDataController {

    private final SoundIngestionService ingestionService;

    @PostMapping("/noise-event")
    public ResponseEntity<?> ingestNoiseEvent(@Valid @RequestBody SoundDataIngestRequest request) {
        if (!ingestionService.isOverThreshold(request)) {
            return ResponseEntity.noContent().build();
        }
        Long id = ingestionService.saveNoiseEvent(request);
        return ResponseEntity.status(201).body(new SoundDataResponse(id));
    }
}
