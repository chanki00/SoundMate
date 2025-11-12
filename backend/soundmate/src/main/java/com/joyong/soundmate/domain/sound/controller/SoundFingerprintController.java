package com.joyong.soundmate.domain.sound.controller;

import com.joyong.soundmate.domain.sound.dto.request.FingerprintCreateRequest;
import com.joyong.soundmate.domain.sound.dto.request.SoundStemCreateRequest;
import com.joyong.soundmate.domain.sound.dto.response.FingerprintResponse;
import com.joyong.soundmate.domain.sound.dto.response.SoundStemResponse;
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

    @PostMapping("/stems")
    public ResponseEntity<FingerprintResponse> createFingerprintViaStems(@Valid @RequestBody FingerprintCreateRequest request) {
        Long fingerprintId = soundFingerprintService.createFingerprint(request);
        return ResponseEntity.status(201).body(new FingerprintResponse(fingerprintId));
    }

    @PostMapping("/fingerprint")
    public ResponseEntity<SoundStemResponse> createStemViaFingerprint(@Valid @RequestBody SoundStemCreateRequest request) {
        Long stemId = soundFingerprintService.createStem(request);
        return ResponseEntity.status(201).body(new SoundStemResponse(stemId));
    }
}
