package com.joyong.soundmate.domain.manager.repository;

import com.joyong.soundmate.domain.manager.entity.Manager;
import com.joyong.soundmate.domain.manager.entity.ManagerReport;
import com.joyong.soundmate.domain.sting.entity.Sting;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ManagerReportRepository extends JpaRepository<ManagerReport, Long> {

    boolean existsBySting(Sting sting);

    Optional<ManagerReport> findBySting(Sting sting);

    List<ManagerReport> findAllByManager(Manager manager);

    @EntityGraph(attributePaths = {
            "manager",
            "manager.apt",
            "sting",
            "sting.victimRoom",
            "sting.victimRoom.apartment",
            "sting.stingerRoom"
    })
    List<ManagerReport> findAll();
}
