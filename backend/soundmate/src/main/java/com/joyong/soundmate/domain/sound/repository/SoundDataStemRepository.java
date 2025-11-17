package com.joyong.soundmate.domain.sound.repository;

import com.joyong.soundmate.domain.sound.entity.SoundDataStem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface SoundDataStemRepository extends JpaRepository<SoundDataStem, Long> {

    @Query("select s from SoundDataStem s where s.soundData.id = :soundDataId and s.stemType = :stemType")
    Optional<SoundDataStem> findBySoundDataIdAndStemType(
            @Param("soundDataId") Long soundDataId,
            @Param("stemType") String stemType
    );
}
