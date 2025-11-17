package com.joyong.soundmate.domain.sound.controller;

import com.joyong.soundmate.domain.sound.dto.request.SoundDataIngestRequest;
import com.joyong.soundmate.domain.sound.dto.response.NoiseEventResponse;
import com.joyong.soundmate.domain.sound.dto.response.SoundDataResponse;
import com.joyong.soundmate.domain.sound.service.SoundIngestionService;
import com.joyong.soundmate.domain.sound.service.SoundQueryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/sound")
@RequiredArgsConstructor
public class SoundDataController {

    private final SoundIngestionService ingestionService;
    private final SoundQueryService soundQueryService;

    @PostMapping("/noise-event")
    public ResponseEntity<?> ingestNoiseEvent(@Valid @RequestBody SoundDataIngestRequest request) {
        if (!ingestionService.isOverThreshold(request)) {
            return ResponseEntity.noContent().build();
        }
        Long id = ingestionService.saveNoiseEvent(request);
        return ResponseEntity.status(201).body(new SoundDataResponse(id));
    }

    @GetMapping("/{roomId}/noise-event")
    public ResponseEntity<List<NoiseEventResponse>> getMyNoiseEvents(@PathVariable Long roomId,
                                                                     @RequestParam("start")
                                                                     @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
                                                                     LocalDateTime start,
                                                                     @RequestParam("end")
                                                                     @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
                                                                     LocalDateTime end) {
        return ResponseEntity.ok(soundQueryService.getMyNoiseEvents(roomId, start, end));
    }
}
