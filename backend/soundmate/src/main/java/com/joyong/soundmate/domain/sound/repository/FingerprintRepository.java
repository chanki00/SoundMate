package com.joyong.soundmate.domain.sound.repository;

import com.joyong.soundmate.domain.sound.entity.Fingerprint;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FingerprintRepository extends JpaRepository<Fingerprint, Long> {
}
