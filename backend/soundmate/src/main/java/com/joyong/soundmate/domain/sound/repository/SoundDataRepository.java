package com.joyong.soundmate.domain.sound.repository;

import com.joyong.soundmate.domain.sound.entity.SoundData;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SoundDataRepository extends JpaRepository<SoundData, Long> { }
