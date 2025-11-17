package com.joyong.soundmate.domain.sound.enums;

import com.fasterxml.jackson.annotation.JsonCreator;

import java.util.Arrays;

public enum SoundLabel {
    ADULT_FOOTSTEP("어른발걸음소리"),
    CHILD_FOOTSTEP("아이들발걸음소리"),
    HAMMER("망치질소리"),
    FURNITURE_DRAG("가구끄는소리"),
    DOOR_CLOSE("문여닫는소리"),
    TREADMILL_RUN("런닝머신에서뛰는소리"),
    GOLF_PUTT("골프퍼팅(골굴리는소리)"),
    TOILET_FLUSH("화장실물내리는소리"),
    SHOWER("샤워할때물소리"),
    WASHER_DRUM("드럼세탁기소리"),
    WASHER_IMPELLER("통돌이세탁기소리"),
    VACUUM("진공청소기소리"),
    DISHWASHER("식기세척기소리"),
    VIOLIN("바이올린연주소리"),
    PIANO("피아노연주소리"),
    DOG_BARK("강아지짓는소리"),
    CAT_MEOW("고양이우는소리");

    private final String description;

    SoundLabel(String description) {
        this.description = description;
    }

    public String getDescription() {
        return description;
    }

    @JsonCreator
    public static SoundLabel fromValue(String value) {
        if (value == null) {
            return null;
        }
        return Arrays.stream(values())
                .filter(label -> label.name().equalsIgnoreCase(value) || label.description.equals(value))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown sound label: " + value));
    }
}
