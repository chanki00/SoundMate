package com.joyong.soundmate.domain.sting.dto.response;

//소음 종류별 퍼센트
public record NoiseChip(
        String label,
        int percent
) {}
