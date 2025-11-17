package com.joyong.soundmate.domain.sound.repository;

import com.joyong.soundmate.domain.sound.entity.Fingerprint;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FingerprintRepository extends JpaRepository<Fingerprint, Long> {

    List<Fingerprint> findByStem_Id(Long stemId);

    List<Fingerprint> findByStem_IdAndHashValue(Long stemId, String hashValue);

    List<Fingerprint> findByHashValue(String hashValue);

    @Query("select count(distinct f.hashValue) from Fingerprint f where f.stem.id = :stemId")
    Long countDistinctHashValuesByStemId(@Param("stemId") Long stemId);
}
