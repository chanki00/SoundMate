package com.joyong.soundmate.domain.alarm.service;

import com.joyong.soundmate.domain.alarm.dto.AlarmListItem;
import com.joyong.soundmate.domain.alarm.entity.Alarm;
import com.joyong.soundmate.domain.alarm.enums.AlarmType;
import com.joyong.soundmate.domain.alarm.repository.AlarmRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class AlarmQueryService {

    private final AlarmRepository alarmRepository;


    @Transactional(readOnly = true)
    public Slice<AlarmListItem> list(String typeKey,
                                     Long myRoomId,
                                     Long lastId,
                                     int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "alarmId"));
        String k = (typeKey == null ? "all" : typeKey.trim().toLowerCase(Locale.ROOT));

        Slice<Alarm> slice = switch (k) {
            // ✅ “내가 찌른 알림”
            case "찌르기", "sent", "poke" ->
                    alarmRepository.findSentToOthers(myRoomId, AlarmType.STING, lastId, pageable);

            // ✅ “내가 찔린 알림”
            case "찌르기당함", "received", "stung" ->
                    alarmRepository.findReceivedByType(myRoomId, AlarmType.STING, lastId, pageable);

            // ✅ “자가 경고”
            case "자가경고", "self", "self_warning" ->
                    alarmRepository.findSentByType(myRoomId, AlarmType.SELF_WARNING, lastId, pageable);

            // ✅ “전체”
            case "전체", "all" ->
                    alarmRepository.findAllForRoom(myRoomId, lastId, pageable);

            default ->
                    throw new IllegalArgumentException("지원하지 않는 type: " + typeKey);
        };



        return slice.map(a -> toItemForPerspective(a, myRoomId)); // 👈 관점 매핑
    }

    private AlarmListItem toItemForPerspective(Alarm a, Long myRoomId) {
        Long sId = a.getSender() != null ? a.getSender().getId() : null;
        Long rId = a.getReceiver() != null ? a.getReceiver().getId() : null;
        boolean isMine = Objects.equals(a.getSender().getId(), myRoomId);
        boolean isReceived = Objects.equals(a.getReceiver().getId(), myRoomId);

        // 내가 찌른 알림은 항상 읽은 것으로 간주
        boolean read = isMine ? true : a.isRead();

        // unread는 “읽지 않은 수신 알림만”
        boolean unread = isReceived && !read;
        String displayBody;

        if (a.getType() == AlarmType.SELF_WARNING) {
            displayBody = (a.getBody() == null || a.getBody().isBlank())
                    ? "자가 경고가 생성되었습니다."
                    : a.getBody();
        } else if (a.getType() == AlarmType.STING) {
            if (Objects.equals(sId, myRoomId)) {
                // ✅ 내가 보낸 모든 찌르기(ACK이든, 피해자에게 간 Row든) → 동일 문구로 통일
                displayBody = "찌르기 알림이 전송되었습니다.";
            } else if (Objects.equals(rId, myRoomId)) {
                // 내가 받은 찌르기
                displayBody = "이웃이 나를 찔렀습니다.";
            } else {
                // 관리자/타인 관점 등
                displayBody = (a.getBody() == null || a.getBody().isBlank())
                        ? "알림이 도착했습니다."
                        : a.getBody();
            }
        } else {
            displayBody = (a.getBody() == null || a.getBody().isBlank())
                    ? "알림이 도착했습니다."
                    : a.getBody();
        }

        return new AlarmListItem(
                a.getAlarmId(),
                a.getType(),
                sId,
                a.getSender() != null ? a.getSender().getLabel() : null,
                rId,
                a.getReceiver() != null ? a.getReceiver().getLabel() : null,
                displayBody,        // ← 관점 치환된 문구를 body로 내려줌
                a.isRead(),
                a.getCreatedAt(),
                a.getSentAt(),
                unread
        );
    }
}
