package com.joyong.soundmate.domain.sound.controller;

import com.joyong.soundmate.domain.sound.dto.request.SoundTypeUpsertRequest;
import com.joyong.soundmate.domain.sound.dto.response.SoundTypeResponse;
import com.joyong.soundmate.domain.sound.service.SoundClassificationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sound")
public class SoundTypeController {

    private final SoundClassificationService classificationService;

    public SoundTypeController(SoundClassificationService classificationService) {
        this.classificationService = classificationService;
    }

    @PostMapping("/types")
    public ResponseEntity<SoundTypeResponse> upsertTypes(@Valid @RequestBody SoundTypeUpsertRequest request) {
        Long lastId = classificationService.upsertSoundType(request);
        return ResponseEntity.ok(new SoundTypeResponse(lastId));
    }
}
