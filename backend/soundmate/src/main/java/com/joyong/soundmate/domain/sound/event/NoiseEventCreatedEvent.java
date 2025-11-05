package com.joyong.soundmate.domain.sound.event;

public record NoiseEventCreatedEvent(
        Long soundDataId,
        Long roomId
) { }