package com.joyong.soundmate.domain.sound.dto.request;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record SoundTypeUpsertRequest(
        @NotNull Long soundDataId,
        @NotNull List<TypeItem> items
) {
    public static record TypeItem(
            @NotNull SoundLabel label,
            @Min(0) @Max(100) Integer confidence
    ) {}
}
