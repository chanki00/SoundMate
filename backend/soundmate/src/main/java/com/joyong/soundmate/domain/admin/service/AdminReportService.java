package com.joyong.soundmate.domain.admin.service;

import com.joyong.soundmate.domain.admin.dto.response.AdminReportResponse;
import com.joyong.soundmate.domain.manager.entity.ManagerReport;
import com.joyong.soundmate.domain.manager.repository.ManagerReportRepository;
import com.joyong.soundmate.domain.sting.entity.Sting;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminReportService {

    private final ManagerReportRepository managerReportRepository;

    public List<AdminReportResponse> getReports() {
        List<ManagerReport> reports = managerReportRepository.findAll();

        return reports.stream()
                .map(this::toResponse)
                .toList();
    }

    private AdminReportResponse toResponse(ManagerReport managerReport) {
        Sting sting = managerReport.getSting();

        return new AdminReportResponse(
                managerReport.getId(),
                managerReport.getManager().getId(),
                managerReport.getManager().getApt().getId(),
                sting.getVictimRoom().getId(),
                sting.getVictimRoom().getLabel(),
                sting.getId(),
                sting.getStingerRoom() != null ? sting.getStingerRoom().getId() : null,
                sting.getAvgDb(),
                sting.getMaxDb(),
                sting.getNoiseType(),
                sting.getStatus().name(),
                sting.getCreatedAt()
        );
    }
}
