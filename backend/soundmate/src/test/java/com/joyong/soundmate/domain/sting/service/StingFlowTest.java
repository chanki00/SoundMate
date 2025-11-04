//// src/test/java/com/joyong/soundmate/domain/sting/service/StingFlowTest.java
//package com.joyong.soundmate.domain.sting.service;
//
//import com.joyong.soundmate.domain.alarm.port.out.SendPushPort;
//import com.joyong.soundmate.domain.alarm.port.out.ResolveRecipientsPort; // ✅ 추가
//import com.joyong.soundmate.domain.room.entity.Apt;
//import com.joyong.soundmate.domain.room.entity.Room;
//import com.joyong.soundmate.domain.room.repository.AptRepository;
//import com.joyong.soundmate.domain.room.repository.RoomRepository;
//import com.joyong.soundmate.domain.sting.dto.request.StingCreateRequest;
//import com.joyong.soundmate.domain.sting.dto.response.StingResponse;
//import org.junit.jupiter.api.Test;
//import org.mockito.ArgumentCaptor;
//import org.mockito.Mockito;
//import org.springframework.beans.factory.annotation.Autowired;
//import org.springframework.boot.test.context.SpringBootTest;
//import org.springframework.boot.test.context.TestConfiguration;
//import org.springframework.context.annotation.Bean;
//import org.springframework.context.annotation.Primary;
//import org.springframework.test.context.TestPropertySource;
//
//import java.util.List;
//import java.util.Map;
//
//import static org.assertj.core.api.Assertions.assertThat;
//import static org.mockito.Mockito.timeout;
//import static org.mockito.Mockito.verify;
//import static org.mockito.Mockito.when;
//
//@SpringBootTest
//@TestPropertySource(properties = {
//        "firebase.enabled=false"   // 테스트에서 FCM 비활성화
//})
//class StingFlowTest {
//
//    @Autowired StingService stingService;
//    @Autowired RoomRepository roomRepository;
//    @Autowired AptRepository aptRepository;
//
//    // ✅ 테스트용 mock 빈들
//    @Autowired SendPushPort sendPushPort;
//    @Autowired ResolveRecipientsPort resolveRecipientsPort; // ✅ 여기로 주입받음
//
//    @TestConfiguration
//    static class TestBeans {
//        @Bean @Primary
//        SendPushPort sendPushPortMock() {
//            return Mockito.mock(SendPushPort.class);
//        }
//        @Bean(name = "resolveRecipientsPortMock") @Primary
//        ResolveRecipientsPort resolveRecipientsPortMock() {
//            return Mockito.mock(ResolveRecipientsPort.class);
//        }
//    }
//
//    @Test
//    void createAll_thenSendsPushWithAlarmTypeAndFixedBody() {
//        // given: Apt → Room(피해/가해) 저장
//        Apt apt = aptRepository.save(Apt.builder()
//                .build());
//
//        Room victim = roomRepository.save(Room.builder()
//                .apartment(apt)
//                .roomNumber("101")
//                .label("101호")
//                .floor(1L)
//                .stack(1L)
//                .build());
//
//        Room stinger = roomRepository.save(Room.builder()
//                .apartment(apt)
//                .roomNumber("205")
//                .label("205호")
//                .floor(2L)
//                .stack(5L)
//                .build());
//
//        // ✅ 알림 수신자 토큰을 포트에서 반환하도록 스텁
//        when(resolveRecipientsPort.resolveTokensForRoom(victim.getId()))
//                .thenReturn(List.of("dummy_fcm_token"));
//
//        // when: 찌르기 생성 (커밋 후 이벤트에서 푸시 시도)
//        List<StingResponse> res = stingService.createAll(List.of(
//                new StingCreateRequest(victim.getId(), stinger.getId(), 60L, 80L, "TV")
//        ));
//
//        // then
//        assertThat(res).hasSize(1);
//
//        ArgumentCaptor<List<String>> tokensCap = ArgumentCaptor.forClass(List.class);
//        ArgumentCaptor<String> titleCap = ArgumentCaptor.forClass(String.class);
//        ArgumentCaptor<String> bodyCap  = ArgumentCaptor.forClass(String.class);
//        ArgumentCaptor<Map<String,String>> dataCap = ArgumentCaptor.forClass(Map.class);
//
//        // AFTER_COMMIT 고려해 timeout 사용
//        verify(sendPushPort, timeout(2000)).sendToTokens(
//                tokensCap.capture(), titleCap.capture(), bodyCap.capture(), dataCap.capture()
//        );
//
//        assertThat(tokensCap.getValue()).containsExactly("dummy_fcm_token");
//        assertThat(titleCap.getValue()).isEqualTo("Soundmate");
//        assertThat(bodyCap.getValue()).isEqualTo("찌르기를 보냈습니다");
//        assertThat(dataCap.getValue().get("alarmType")).isEqualTo("STING_CREATED");
//    }
//}
