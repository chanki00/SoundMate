package com.joyong.soundmate.domain.sound.dto.response;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;

public record NoiseEventTypeResponse(
        Long soundTypeId,
        SoundLabel label,
        Integer confidence
) {}
