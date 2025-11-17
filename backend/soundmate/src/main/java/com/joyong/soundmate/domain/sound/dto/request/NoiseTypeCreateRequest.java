package com.joyong.soundmate.domain.sound.dto.request;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record NoiseTypeCreateRequest(
        @NotNull Long soundDataId,
        @NotEmpty List<NoiseTypeItem> items
) {
    public record NoiseTypeItem(
            @NotNull SoundLabel type,
            @DecimalMin("0.0") @DecimalMax("100.0") Double predictedValue
    ) {}
}
