package com.joyong.soundmate.domain.report.service;

import com.joyong.soundmate.domain.sound.entity.SoundData;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** 읽기 전용 집계 리포지토리 (네이티브 쿼리) */
public interface ReportProjection extends Repository<SoundData, Long> {

    // 주간 평균/최대 (SoundData)
    @Query(value = """
        SELECT COALESCE(ROUND(AVG(sd.avg_dB)),0) AS weekly_avg,
               COALESCE(MAX(sd.max_dB),0)       AS weekly_max
          FROM sound_data sd
         WHERE sd.room_id = :roomId
           AND sd.start_time >= :from
           AND sd.start_time <  :to
        """, nativeQuery = true)
    Map<String,Object> weeklyAvgAndMax(@Param("roomId") Long roomId,
                                       @Param("from") LocalDateTime from,
                                       @Param("to") LocalDateTime to);

    // 내가 '찌른' 횟수 (sting_room_id = me)
    @Query(value = """
        SELECT COUNT(*) AS c
          FROM sting_list s
         WHERE s.sting_room_id = :roomId
           AND s.time >= :from
           AND s.time <  :to
        """, nativeQuery = true)
    Map<String,Object> countSting(@Param("roomId") Long roomId,
                                  @Param("from") LocalDateTime from,
                                  @Param("to") LocalDateTime to);

    // 내가 '찔린' 횟수 (room_id = me)
    @Query(value = """
        SELECT COUNT(*) AS c
          FROM sting_list s
         WHERE s.room_id = :roomId
           AND s.time >= :from
           AND s.time <  :to
        """, nativeQuery = true)
    Map<String,Object> countStung(@Param("roomId") Long roomId,
                                  @Param("from") LocalDateTime from,
                                  @Param("to") LocalDateTime to);

    // 주간 시계열 비교(HOUR)
    @Query(value = """
        WITH my_apt AS (
          SELECT r.apt_id AS apt_id
            FROM room r
           WHERE r.room_id = :roomId
           LIMIT 1
        ),
        hd AS (
          SELECT date_trunc('hour', sd.start_time) AS bucket,
                 ROUND(AVG(sd.avg_dB)) AS avg_db,
                 MAX(sd.max_dB)        AS max_db
            FROM sound_data sd
           WHERE sd.room_id = :roomId
             AND sd.start_time >= :from
             AND sd.start_time <  :to
           GROUP BY 1
        ),
        bd AS (
          SELECT date_trunc('hour', sd.start_time) AS bucket,
                 ROUND(AVG(sd.avg_dB)) AS avg_db,
                 MAX(sd.max_dB)        AS max_db
            FROM sound_data sd
            JOIN room r ON r.room_id = sd.room_id
            JOIN my_apt a ON a.apt_id = r.apt_id
           WHERE sd.start_time >= :from
             AND sd.start_time <  :to
           GROUP BY 1
        )
        SELECT to_char(COALESCE(hd.bucket, bd.bucket),'YYYY-MM-DD HH24:00') AS bucket,
               hd.avg_db AS hd_avg, hd.max_db AS hd_max,
               bd.avg_db AS bd_avg, bd.max_db AS bd_max
          FROM hd
          FULL OUTER JOIN bd ON hd.bucket = bd.bucket
         ORDER BY bucket
        """, nativeQuery = true)
    List<Map<String,Object>> hourlyCompare(@Param("roomId") Long roomId,
                                           @Param("from") LocalDateTime from,
                                           @Param("to") LocalDateTime to);

    // 주간 시계열 비교(DAY)
    @Query(value = """
        WITH params AS (
          SELECT CAST(:from AS timestamp) AS from_ts,
                 CAST(:to   AS timestamp) AS to_ts
        ),
        my_apt AS (
          SELECT r.apt_id AS apt_id
            FROM room r WHERE r.room_id = :roomId LIMIT 1
        ),
        days AS (
          SELECT generate_series(date_trunc('day', p.from_ts),
                                 date_trunc('day', p.to_ts) - interval '1 day',
                                 interval '1 day') AS bucket
            FROM params p
        ),
        hd AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 ROUND(AVG(sd.avg_dB)) AS avg_db,
                 MAX(sd.max_dB)        AS max_db
            FROM sound_data sd
           WHERE sd.room_id = :roomId
             AND sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
           GROUP BY 1
        ),
        bd AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 ROUND(AVG(sd.avg_dB)) AS avg_db,
                 MAX(sd.max_dB)        AS max_db
            FROM sound_data sd
            JOIN room r ON r.room_id = sd.room_id
            JOIN my_apt a ON a.apt_id = r.apt_id
           WHERE sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
           GROUP BY 1
        )
        SELECT to_char(d.bucket,'YYYY-MM-DD') AS bucket,
               hd.avg_db AS hd_avg, hd.max_db AS hd_max,
               bd.avg_db AS bd_avg, bd.max_db AS bd_max
          FROM days d
          LEFT JOIN hd ON d.bucket = hd.bucket
          LEFT JOIN bd ON d.bucket = bd.bucket
         ORDER BY bucket
        """, nativeQuery = true)
    List<Map<String,Object>> dailyCompare(@Param("roomId") Long roomId,
                                          @Param("from") LocalDateTime from,
                                          @Param("to") LocalDateTime to);

    // 요일별 최대 dB (내 세대 vs 다른 세대)
    @Query(value = """
        WITH params AS (
          SELECT CAST(:from AS timestamp) AS from_ts,
                 CAST(:to   AS timestamp) AS to_ts
        ),
        my_apt AS (
          SELECT r.apt_id AS apt_id
            FROM room r
           WHERE r.room_id = :roomId
           LIMIT 1
        ),
        days AS (
          SELECT generate_series(date_trunc('day', p.from_ts),
                                 date_trunc('day', p.to_ts) - interval '1 day',
                                 interval '1 day') AS bucket
            FROM params p
        ),
        household AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 MAX(sd.max_dB) AS value
            FROM sound_data sd
           WHERE sd.room_id = :roomId
             AND sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
           GROUP BY 1
        ),
        others AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 MAX(sd.max_dB) AS value
            FROM sound_data sd
            JOIN room r ON r.room_id = sd.room_id
            JOIN my_apt a ON a.apt_id = r.apt_id
           WHERE sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
             AND sd.room_id <> :roomId
           GROUP BY 1
        )
        SELECT to_char(d.bucket, 'YYYY-MM-DD') AS bucket,
               COALESCE(h.value, 0) AS household,
               COALESCE(o.value, 0) AS others
          FROM days d
          LEFT JOIN household h ON d.bucket = h.bucket
          LEFT JOIN others o ON d.bucket = o.bucket
         ORDER BY bucket
        """, nativeQuery = true)
    List<Map<String,Object>> weeklyDailyMaxDb(@Param("roomId") Long roomId,
                                              @Param("from") LocalDateTime from,
                                              @Param("to") LocalDateTime to);

    // 요일별 평균 dB (내 세대 vs 다른 세대)
    @Query(value = """
        WITH params AS (
          SELECT CAST(:from AS timestamp) AS from_ts,
                 CAST(:to   AS timestamp) AS to_ts
        ),
        my_apt AS (
          SELECT r.apt_id AS apt_id
            FROM room r
           WHERE r.room_id = :roomId
           LIMIT 1
        ),
        days AS (
          SELECT generate_series(date_trunc('day', p.from_ts),
                                 date_trunc('day', p.to_ts) - interval '1 day',
                                 interval '1 day') AS bucket
            FROM params p
        ),
        household AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 ROUND(AVG(sd.avg_dB)) AS value
            FROM sound_data sd
           WHERE sd.room_id = :roomId
             AND sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
           GROUP BY 1
        ),
        others AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 ROUND(AVG(sd.avg_dB)) AS value
            FROM sound_data sd
            JOIN room r ON r.room_id = sd.room_id
            JOIN my_apt a ON a.apt_id = r.apt_id
           WHERE sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
             AND sd.room_id <> :roomId
           GROUP BY 1
        )
        SELECT to_char(d.bucket, 'YYYY-MM-DD') AS bucket,
               COALESCE(h.value, 0) AS household,
               COALESCE(o.value, 0) AS others
          FROM days d
          LEFT JOIN household h ON d.bucket = h.bucket
          LEFT JOIN others o ON d.bucket = o.bucket
         ORDER BY bucket
        """, nativeQuery = true)
    List<Map<String,Object>> weeklyDailyAvgDb(@Param("roomId") Long roomId,
                                              @Param("from") LocalDateTime from,
                                              @Param("to") LocalDateTime to);

    // 요일별 소음 감지 횟수(=duration slot count)
    @Query(value = """
        WITH params AS (
          SELECT CAST(:from AS timestamp) AS from_ts,
                 CAST(:to   AS timestamp) AS to_ts
        ),
        my_apt AS (
          SELECT r.apt_id AS apt_id
            FROM room r
           WHERE r.room_id = :roomId
           LIMIT 1
        ),
        days AS (
          SELECT generate_series(date_trunc('day', p.from_ts),
                                 date_trunc('day', p.to_ts) - interval '1 day',
                                 interval '1 day') AS bucket
            FROM params p
        ),
        household AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 COUNT(*) AS value
            FROM sound_data sd
           WHERE sd.room_id = :roomId
             AND sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
           GROUP BY 1
        ),
        others AS (
          SELECT date_trunc('day', sd.start_time) AS bucket,
                 COUNT(*) AS value
            FROM sound_data sd
            JOIN room r ON r.room_id = sd.room_id
            JOIN my_apt a ON a.apt_id = r.apt_id
           WHERE sd.start_time >= (SELECT from_ts FROM params)
             AND sd.start_time <  (SELECT to_ts   FROM params)
             AND sd.room_id <> :roomId
           GROUP BY 1
        )
        SELECT to_char(d.bucket, 'YYYY-MM-DD') AS bucket,
               COALESCE(h.value, 0) AS household,
               COALESCE(o.value, 0) AS others
          FROM days d
          LEFT JOIN household h ON d.bucket = h.bucket
          LEFT JOIN others o ON d.bucket = o.bucket
         ORDER BY bucket
        """, nativeQuery = true)
    List<Map<String,Object>> weeklyDailyDurationCount(@Param("roomId") Long roomId,
                                                      @Param("from") LocalDateTime from,
                                                      @Param("to") LocalDateTime to);

    // 주간 소음 타입 Top3 (GPU 연동 후)
    @Query(value = """
        SELECT st.type AS label,
               COUNT(*) AS cnt
          FROM sound_type st
          JOIN sound_data sd ON sd.sound_data_id = st.sound_data_id
         WHERE sd.room_id = :roomId
           AND sd.start_time >= :from
           AND sd.start_time <  :to
         GROUP BY st.type
         ORDER BY cnt DESC
         LIMIT 3
        """, nativeQuery = true)
    List<Map<String,Object>> weeklyNoiseTypeTop3(@Param("roomId") Long roomId,
                                                 @Param("from") LocalDateTime from,
                                                 @Param("to") LocalDateTime to);

    @Query(value = """
        SELECT COUNT(*) AS total
          FROM sound_type st
          JOIN sound_data sd ON sd.sound_data_id = st.sound_data_id
         WHERE sd.room_id = :roomId
           AND sd.start_time >= :from
           AND sd.start_time <  :to
        """, nativeQuery = true)
    Map<String,Object> weeklyNoiseTypeTotal(@Param("roomId") Long roomId,
                                            @Param("from") LocalDateTime from,
                                            @Param("to") LocalDateTime to);

    @Query(value = """
        SELECT CAST(EXTRACT(HOUR FROM sd.start_time) AS INTEGER) AS hour,
               COUNT(*) AS cnt
          FROM sound_type st
          JOIN sound_data sd ON sd.sound_data_id = st.sound_data_id
         WHERE sd.room_id = :roomId
           AND sd.start_time >= :from
           AND sd.start_time <  :to
           AND st.type = :type
         GROUP BY hour
         ORDER BY cnt DESC
         LIMIT 1
        """, nativeQuery = true)
    Map<String,Object> weeklyNoiseTypePeakHour(@Param("roomId") Long roomId,
                                               @Param("from") LocalDateTime from,
                                               @Param("to") LocalDateTime to,
                                               @Param("type") String type);

    // 같은 아파트 내 다른 세대 주간 평균 dB
    @Query(value = """
        WITH my_apt AS (
          SELECT r.apt_id AS apt_id
            FROM room r
           WHERE r.room_id = :roomId
           LIMIT 1
        )
        SELECT ROUND(AVG(sd.avg_dB)) AS weekly_avg
          FROM sound_data sd
          JOIN room r ON r.room_id = sd.room_id
          JOIN my_apt a ON a.apt_id = r.apt_id
         WHERE sd.start_time >= :from
           AND sd.start_time <  :to
           AND sd.room_id <> :roomId
        """, nativeQuery = true)
    Map<String,Object> weeklyOthersAvg(@Param("roomId") Long roomId,
                                       @Param("from") LocalDateTime from,
                                       @Param("to") LocalDateTime to);
}
