/*
-- ========== ROOM ==========
INSERT INTO room (apt_unit_label, floor, stack) VALUES
('101호', 1, 1),
('102호', 1, 2),
('201호', 2, 1),
('202호', 2, 2),
('301호', 3, 1),
('302호', 3, 2);

-- ========== SOUND_DATA ==========
INSERT INTO sound_data (room_id, start_time, end_time, avg_dB, start_dB, max_dB)
SELECT r.room_id,
       sd.start_time::timestamp,
       sd.end_time::timestamp,
       sd.avg_db,
       sd.start_db,
       sd.max_db
FROM (
    VALUES
        ('101호', '2025-10-28 21:55:00', '2025-10-29 07:58:00', 63, 55, 74),
        ('102호', '2025-10-28 22:10:00', '2025-10-29 10:30:00', 58, 50, 67),
        ('201호', '2025-10-28 23:05:00', '2025-10-29 13:10:00', 66, 58, 78),
        ('202호', '2025-10-28 19:30:00', '2025-10-29 13:20:00', 52, 47, 61),
        ('301호', '2025-10-28 22:30:00', '2025-10-29 13:32:00', 70, 65, 82),
        ('302호', '2025-10-28 06:30:00', '2025-10-29 06:45:00', 72, 60, 85)
) AS sd(label, start_time, end_time, avg_db, start_db, max_db)
JOIN room r ON r.apt_unit_label = sd.label;

-- ========== SOUND_TYPE ==========
-- enum 문자열은 프로젝트의 SoundLabel과 일치해야 함
INSERT INTO sound_type (sound_data_id, type, predicted_value)
SELECT sd.sound_data_id,
       st.type,
       st.predicted_value
FROM (
    SELECT s.sound_data_id, r.apt_unit_label
    FROM sound_data s
    JOIN room r ON r.room_id = s.room_id
) AS sd
JOIN (
    VALUES
        ('101호', 'ADULT_FOOTSTEP', 85),
        ('102호', 'WASHER_DRUM',    80),
        ('201호', 'CHILD_FOOTSTEP', 90),
        ('202호', 'PIANO',          70),
        ('301호', 'FURNITURE_DRAG', 95),
        ('302호', 'TREADMILL_RUN',  88)
) AS st(label, type, predicted_value)
    ON st.label = sd.apt_unit_label;

-- ========== STING_LIST ==========
-- 202호(우리집)가 301/201/102 세대를 신고한 예시 데이터
INSERT INTO sting_list (victim_room_id, stinger_room_id, avg_dB, max_dB, noise_type, time, status)
SELECT victim.room_id,
       stinger.room_id,
       data.avg_db,
       data.max_db,
       data.noise_type,
       data.event_time::timestamp,
       data.status
FROM (
    VALUES
        ('301호', '202호', 70, 82, '가구 끄는 소리',     '2025-10-28 22:40:00', 'STING'),
        ('201호', '202호', 66, 78, '아이들 발걸음소리', '2025-10-28 23:15:00', 'STING'),
        ('102호', '202호', 58, 67, '세탁기소리',         '2025-10-28 22:25:00', 'STING')
) AS data(victim_label, stinger_label, avg_db, max_db, noise_type, event_time, status)
JOIN room victim ON victim.apt_unit_label = data.victim_label
JOIN room stinger ON stinger.apt_unit_label = data.stinger_label;
*/
