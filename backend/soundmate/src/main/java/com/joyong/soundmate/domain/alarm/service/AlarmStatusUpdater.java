package com.joyong.soundmate.domain.alarm.service;

import com.joyong.soundmate.domain.alarm.enums.SendStatus;
import com.joyong.soundmate.domain.alarm.repository.AlarmRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AlarmStatusUpdater {
    private final AlarmRepository alarmRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void update(Long alarmId, SendStatus status, LocalDateTime sentAt) {
        alarmRepository.updateStatus(alarmId, status, sentAt);
    }
}
