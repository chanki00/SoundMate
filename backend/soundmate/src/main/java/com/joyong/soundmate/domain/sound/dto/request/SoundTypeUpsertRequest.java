package com.joyong.soundmate.domain.sound.dto.request;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record SoundTypeUpsertRequest(
        @NotNull Long soundDataId,
        @NotNull List<TypeItem> items
) {
    public static record TypeItem(
            @NotNull SoundLabel label,
            @DecimalMin("0.0") @DecimalMax("100.0") Double confidence
    ) {}
}
