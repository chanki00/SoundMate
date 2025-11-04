package com.joyong.soundmate.domain.alarm.application.event;


import com.joyong.soundmate.domain.alarm.entity.Alarm;

public record AlarmCreatedEvent(Alarm alarm) {}