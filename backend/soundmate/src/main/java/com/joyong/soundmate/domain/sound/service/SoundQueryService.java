package com.joyong.soundmate.domain.sound.service;

import com.joyong.soundmate.domain.sound.repository.SoundDataRepository;
import org.springframework.stereotype.Service;

@Service
public class SoundQueryService {

    private final SoundDataRepository soundDataRepository;

    public SoundQueryService(SoundDataRepository soundDataRepository) {
        this.soundDataRepository = soundDataRepository;
    }

    // TODO: householdId + 기간 조회/집계 메서드 추가 예정
}
