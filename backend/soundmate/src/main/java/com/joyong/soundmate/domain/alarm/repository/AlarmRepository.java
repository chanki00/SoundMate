package com.joyong.soundmate.domain.alarm.repository;


import com.joyong.soundmate.domain.alarm.entity.Alarm;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlarmRepository extends JpaRepository<Alarm, Long> {}