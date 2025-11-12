package com.joyong.soundmate.domain.sound.controller;

import com.joyong.soundmate.domain.sound.dto.request.SoundFingerprintBatchRequest;
import com.joyong.soundmate.domain.sound.dto.response.SoundFingerprintBatchResponse;
import com.joyong.soundmate.domain.sound.service.SoundFingerprintService;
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
public class SoundFingerprintController {

    private final SoundFingerprintService soundFingerprintService;

    @PostMapping("/fingerprint")
    public ResponseEntity<SoundFingerprintBatchResponse> createFingerprintBatch(
            @Valid @RequestBody SoundFingerprintBatchRequest request
    ) {
        SoundFingerprintBatchResponse response = soundFingerprintService.createFingerprints(request);
        return ResponseEntity.status(201).body(response);
    }
}
