package com.joyong.soundmate.domain.sting.event;


import com.joyong.soundmate.domain.sting.entity.Sting;
import java.util.List;

public record StingCreatedEvent(List<Sting> stings) {}