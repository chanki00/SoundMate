package com.joyong.soundmate.domain.alarm.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AlarmTarget {
    public enum Scope { USER, ROOM }

    @Enumerated(EnumType.STRING) @Column(name="target_scope", nullable=false)
    private Scope scope;

    @Column(name="target_id", nullable=false)
    private Long id; // USER_ID or ROOM_ID
}
