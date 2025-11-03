-- ========== ROOM ==========
INSERT INTO room (apt_unit_label, floor, stack) VALUES
('101호', 1, 1),   -- id = 1
('102호', 1, 2),   -- id = 2
('201호', 2, 1),   -- id = 3
('202호', 2, 2),   -- id = 4  (우리집 가정)
('301호', 3, 1),   -- id = 5
('302호', 3, 2);   -- id = 6

-- ========== SOUND_DATA ==========
INSERT INTO sound_data (room_id, start_time, end_time, avg_dB, start_dB, max_dB) VALUES
-- 101호: 성인 발걸음
(1, '2025-10-28 21:55:00', '2025-10-29 07:58:00', 63, 55, 74),   -- sd_id = 1
-- 102호: 세탁기 소리
(2, '2025-10-28 22:10:00', '2025-10-29 10:30:00', 58, 50, 67),   -- sd_id = 2
-- 201호: 아이들 뛰는 소리
(3, '2025-10-28 23:05:00', '2025-10-29 13:10:00', 66, 58, 78),   -- sd_id = 3
-- 202호: 피아노 연주
(4, '2025-10-28 19:30:00', '2025-10-29 13:20:00', 52, 47, 61),   -- sd_id = 4
-- 301호: 가구 끄는 소리
(5, '2025-10-28 22:30:00', '2025-10-29 13:32:00', 70, 65, 82),   -- sd_id = 5
-- 302호: 런닝머신
(6, '2025-10-28 06:30:00', '2025-10-29 06:45:00', 72, 60, 85);   -- sd_id = 6

-- ========== SOUND_TYPE ==========
-- enum 문자열은 네 프로젝트의 SoundLabel과 일치해야 함
INSERT INTO sound_type (sound_data_id, type, predicted_value) VALUES
(1, 'ADULT_FOOTSTEP', 85),
(2, 'WASHER_DRUM',    80),
(3, 'CHILD_FOOTSTEP', 90),
(4, 'PIANO',          70),
(5, 'FURNITURE_DRAG', 95),
(6, 'TREADMILL_RUN',  88);

-- ========== STING_LIST ==========
-- 202호(우리집 room_id=4)가 301/201/102를 찌른 예시
INSERT INTO sting_list (victim_room_id, stinger_room_id, avg_dB, max_dB, noise_type, time, status) VALUES
(5, 4, 70, 82, '가구 끄는 소리',     '2025-10-28 22:40:00', 'ACTIVE'),
(3, 4, 66, 78, '아이들 발걸음소리', '2025-10-28 23:15:00', 'ACTIVE'),
(2, 4, 58, 67, '세탁기소리',         '2025-10-28 22:25:00', 'ACTIVE');
