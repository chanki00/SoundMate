package com.joyong.soundmate.domain.report.repository;

import com.joyong.soundmate.domain.report.entity.Report;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReportRepository extends JpaRepository<Report, Long> { }
