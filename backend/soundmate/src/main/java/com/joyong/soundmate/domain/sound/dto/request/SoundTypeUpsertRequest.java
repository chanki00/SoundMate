package com.joyong.soundmate.domain.sound.dto.request;

import com.joyong.soundmate.domain.sound.enums.SoundLabel;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.util.List;

@Schema(description = "소음 타입 업서트 요청")
public record SoundTypeUpsertRequest(
        @Schema(description = "소음 데이터 ID", example = "42")
        @NotNull Long soundDataId,
        @Schema(description = "소음 라벨/점수 목록")
        @NotNull List<TypeItem> items
) {
    public static record TypeItem(
            @Schema(
                    description = "소음 라벨 (한국어/영어 모두 입력 가능)",
                    example = "어른발걸음소리",
                    allowableValues = {
                            "어른발걸음소리",
                            "아이들발걸음소리",
                            "망치질소리",
                            "가구끄는소리",
                            "문여닫는소리",
                            "런닝머신에서뛰는소리",
                            "골프퍼팅(골굴리는소리)",
                            "화장실물내리는소리",
                            "샤워할때물소리",
                            "드럼세탁기소리",
                            "통돌이세탁기소리",
                            "진공청소기소리",
                            "식기세척기소리",
                            "바이올린연주소리",
                            "피아노연주소리",
                            "강아지짓는소리",
                            "고양이우는소리"
                    }
            )
            @NotNull SoundLabel label,
            @Schema(description = "신뢰도(0~100)", example = "87.5")
            @DecimalMin("0.0") @DecimalMax("100.0") Double confidence
    ) {}
}
