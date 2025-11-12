package com.joyong.soundmate.domain.alarm.interfaces;


import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort;
import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/internal/debug/push")
@RequiredArgsConstructor
public class DebugPushController {

    private final ResolveRecipientsPort recipients;
    private final SendPushPort sender;

    /** 예: /internal/debug/push/to-room/101?title=테스트&body=안녕&type=STING */
    @PostMapping("/to-room/{roomId}")
    public Map<String, Object> sendToRoom(
            @PathVariable Long roomId,
            @RequestParam(defaultValue = "테스트 알림") String title,
            @RequestParam(defaultValue = "FCM data-only 메시지") String body,
            @RequestParam(defaultValue = "STING") String type,
            @RequestParam(required = false) Long stingerRoomId
    ) {
        List<String> tokens = recipients.resolveTokensForRoom(roomId);

        Map<String, String> data = new HashMap<>();
        // 프론트에서 처리할 키들(앱 수신 로직에 맞춰 필요 키 추가)
        data.put("type", type);                 // STING / WARNING 등
        data.put("victimRoomId", String.valueOf(roomId));
        if (stingerRoomId != null) data.put("stingerRoomId", String.valueOf(stingerRoomId));
        data.put("title", title);
        data.put("body", body);
        data.put("deepLink", "soundmate://sting"); // 필요 시 앱 딥링크

        sender.sendDataToTokens(tokens, data);

        Map<String, Object> res = new HashMap<>();
        res.put("tokens", tokens);
        res.put("data", data);
        res.put("count", tokens.size());
        return res;
    }
}