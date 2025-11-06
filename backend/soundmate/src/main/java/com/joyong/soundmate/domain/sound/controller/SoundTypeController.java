package com.joyong.soundmate.domain.sound.controller;

import com.joyong.soundmate.domain.sound.dto.request.NoiseTypeCreateRequest;
import com.joyong.soundmate.domain.sound.dto.request.SoundTypeUpsertRequest;
import com.joyong.soundmate.domain.sound.dto.response.SoundTypeResponse;
import com.joyong.soundmate.domain.sound.service.SoundClassificationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sound")
public class SoundTypeController {

    private final SoundClassificationService classificationService;

    public SoundTypeController(SoundClassificationService classificationService) {
        this.classificationService = classificationService;
    }

    @PostMapping("/noise-type")
    public ResponseEntity<SoundTypeResponse> createNoiseType(@Valid @RequestBody NoiseTypeCreateRequest request) {
        Long id = classificationService.createNoiseType(request);
        return ResponseEntity.status(201).body(new SoundTypeResponse(id));
    }

    @PostMapping("/types")
    public ResponseEntity<SoundTypeResponse> upsertTypes(@Valid @RequestBody SoundTypeUpsertRequest request) {
        Long lastId = classificationService.upsertSoundType(request);
        return ResponseEntity.ok(new SoundTypeResponse(lastId));
    }
}
