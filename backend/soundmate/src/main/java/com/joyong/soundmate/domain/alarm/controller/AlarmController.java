package com.joyong.soundmate.domain.alarm.controller;

import com.joyong.soundmate.domain.alarm.dto.AlarmListItem;
import com.joyong.soundmate.domain.alarm.dto.AlarmReadBulkRequest;
import com.joyong.soundmate.domain.alarm.dto.AlarmReadResponse;
import com.joyong.soundmate.domain.alarm.dto.UnreadCountResponse;
import com.joyong.soundmate.domain.alarm.repository.AlarmRepository;
import com.joyong.soundmate.domain.alarm.service.AlarmQueryService;
import com.joyong.soundmate.domain.alarm.service.AlarmService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Slice;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Alarm", description = "알림 읽음 처리 API")
@RestController
@RequestMapping("/api/alarms")
@RequiredArgsConstructor
public class AlarmController {

    private final AlarmService alarmReadService;
    private final AlarmQueryService alarmQueryService;

    @Operation(summary = "알림 단건 읽음 처리")
    @PatchMapping("/{alarmId}/read")
    public AlarmReadResponse markReadOne(@PathVariable Long alarmId,
                                         @RequestParam("myRoomId") Long myRoomId) {
        int updated = alarmReadService.markRead(alarmId, myRoomId);
        return new AlarmReadResponse(updated > 0, updated);
    }

    @Operation(summary = "알림 벌크 읽음 처리")
    @PatchMapping("/read")
    public AlarmReadResponse markReadBulk(@RequestBody AlarmReadBulkRequest req) {
        int updated = alarmReadService.markReadBulk(req.alarmIds(), req.myRoomId());
        return new AlarmReadResponse(updated > 0, updated);
    }

    @Operation(summary = "안 읽은 알림 개수")
    @GetMapping("/unread-count")
    public UnreadCountResponse unreadCount(@RequestParam("myRoomId") Long myRoomId) {
        long cnt = alarmReadService.countUnread(myRoomId);
        return new UnreadCountResponse(myRoomId, cnt);
    }

    @Operation(summary = "알림 목록 조회(전체, 찌르기, 찌르기당함, 자가경고)")
    @GetMapping("/list/{type}")
    public Slice<AlarmListItem> list(@PathVariable("type") String type,
                                     @RequestParam("myRoomId") Long myRoomId,
                                     @RequestParam(value = "lastId", required = false) Long lastId,
                                     @RequestParam(value = "page", defaultValue = "0") int page,
                                     @RequestParam(value = "size", defaultValue = "20") int size) {
        return alarmQueryService.list(type, myRoomId, lastId, page, size);
    }
}
