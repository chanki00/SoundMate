package com.joyong.soundmate.domain.manager.repository;

import com.joyong.soundmate.domain.manager.entity.Manager;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ManagerRepository extends JpaRepository<Manager, Long> {
    Optional<Manager> findByAptId(Long aptId);
}
