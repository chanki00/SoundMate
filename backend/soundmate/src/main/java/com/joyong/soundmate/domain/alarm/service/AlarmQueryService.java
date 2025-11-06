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
        String key = (typeKey == null ? "all" : typeKey.trim());
        String k = key.toLowerCase(Locale.ROOT);

        // 분류 기준
        // - "찌르기":      type=STING        AND sender=my
        // - "찌르기당함":  type=STING        AND receiver=my
        // - "자가경고":    type=SELF_WARNING AND sender=my
        // - "전체":        sender=my OR receiver=my (type 구분 없이 전부)
        Slice<Alarm> slice = switch (k) {
            case "찌르기", "sent", "poke" ->
                    alarmRepository.findSentByType(myRoomId, AlarmType.STING, lastId, pageable);

            case "찌르기당함", "received", "stung" ->
                    alarmRepository.findReceivedByType(myRoomId, AlarmType.STING, lastId, pageable);

            case "자가경고", "self", "self_warning" ->
                    alarmRepository.findSentByType(myRoomId, AlarmType.SELF_WARNING, lastId, pageable);

            case "전체", "all" ->
                    alarmRepository.findAllForRoom(myRoomId, lastId, pageable);

            default -> throw new IllegalArgumentException("지원하지 않는 type: " + typeKey);
        };

        return slice.map(this::toItem);
    }

    private AlarmListItem toItem(Alarm a) {
        return new AlarmListItem(
                a.getAlarmId(),
                a.getType(),
                a.getSender() != null ? a.getSender().getId() : null,
                a.getSender() != null ? a.getSender().getLabel() : null,
                a.getReceiver() != null ? a.getReceiver().getId() : null,
                a.getReceiver() != null ? a.getReceiver().getLabel() : null,
                a.getBody(),
                a.isRead(),
                a.getCreatedAt(),
                a.getSentAt()
        );
    }
}
