-- SoundMate demo dump for apt/room manager data.
BEGIN;

INSERT INTO apt (apt_id) VALUES (1);

INSERT INTO room (room_number, apt_id, apt_unit_label, floor, stack) VALUES
('101', 1, '101호', 1, 1),
('102', 1, '102호', 1, 2),
('103', 1, '103호', 1, 3),
('104', 1, '104호', 1, 4),
('105', 1, '105호', 1, 5),
('106', 1, '106호', 1, 6),

('201', 1, '201호', 2, 1),
('202', 1, '202호', 2, 2),
('203', 1, '203호', 2, 3),
('204', 1, '204호', 2, 4),
('205', 1, '205호', 2, 5),
('206', 1, '206호', 2, 6),

('301', 1, '301호', 3, 1),
('302', 1, '302호', 3, 2),
('303', 1, '303호', 3, 3),
('304', 1, '304호', 3, 4),
('305', 1, '305호', 3, 5),
('306', 1, '306호', 3, 6);

INSERT INTO manager (apt_id) VALUES (1);

INSERT INTO fcm_token (room_id, token, enabled)
SELECT r.room_id, payload.token, payload.enabled
FROM (
    VALUES
        ('101', 'expo-token-room-101', TRUE),
        ('102', 'expo-token-room-102', TRUE),
        ('201', 'expo-token-room-201', TRUE),
        ('202', 'expo-token-room-202', TRUE),
        ('301', 'expo-token-room-301', TRUE),
        ('302', 'expo-token-room-302', TRUE)
) AS payload(room_number, token, enabled)
JOIN room r ON r.room_number = payload.room_number;

COMMIT;
