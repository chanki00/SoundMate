# SoundMate
층간 소음 문제를 “측정 → 분석 → 소통” 흐름으로 해결하는 생활 소음 케어 서비스입니다.  
라즈베리파이 IoT 센서가 실시간으로 소리를 측정하고, FastAPI AI 서버가 소음 타입을 분류해 Spring Boot 백엔드와 Expo 앱으로 전달합니다. 입주민은 내 소리 기록, 피해 가구 탐색, 맞춤형 경고·리포트로 갈등을 최소화할 수 있습니다.

## 왜 SoundMate인가?
- **보이지 않는 소리를 데이터로 전환**: 라즈베리파이 센서가 dB·주파수 데이터를 수집하고, TensorFlow(YAMNet) 임베딩으로 소음 종류를 해석합니다.
- **갈등이 커지기 전에 대화 유도**: FCM 푸시를 활용해 즉시 “찌르기” 경고를 보내고, 주간 리포트로 상호 이해를 돕습니다.
- **관리 사무소의 업무 부담 감소**: 피해 가구 탐색, 공지 일정 관리, 통계 기반 리포트를 자동화해 반복 민원 대응을 줄입니다.
- **멀티 플랫폼 사용자 경험**: React Native 앱과 웹을 동시에 지원해 입주민·관리자 모두 접근성을 높였습니다.

## 핵심 사용자 시나리오
1. **라즈베리파이 IoT 노드**  
   - 마이크/사운드 센서 → 라즈베리파이 → FastAPI `/api/ai/noise-classify` 업로드  
   - 예측 결과에 소음 세기·타입·라벨이 포함되어 백엔드 `victim-search` API로 전달됩니다.
2. **입주민 단말 등록 & 홈**  
   - 앱에서 동·호 입력 후 등록 코드를 발급받고 FCM 토큰 저장. 홈 화면에서 세대 정보와 대시보드를 확인합니다.
3. **찌르기(경고)**  
   - `/api/noise/rank`로 최근 소음을 탐색 → 가구를 선택해 푸시 알림 발송 → 응답 로그 확인.
4. **주간 리포트 & 내 소리 이벤트**  
   - 여러 통계 API를 조합해 나와 이웃의 평균/최대 dB, 지속 시간, 소음 타입 추세를 비교하고 요약 본문을 생성합니다.
5. **공지·일정 관리**  
   - 관리자는 소음 관련 공지·캠페인을 등록하고, 세대별 리스트에서 즉시 확인할 수 있습니다.

## 아키텍처 한눈에 보기
| 계층 | 설명 |
| --- | --- |
| **IoT Edge** | 라즈베리파이 + 사운드 센서. Python 스크립트로 dB, Mel 스펙트로그램을 생성 후 FastAPI에 업로드. |
| **AI 추론 서버 (`soundmate`)** | FastAPI + TensorFlow Hub YAMNet으로 실시간 소음 타입 분류 및 임베딩 가공. |
| **백엔드 (`backend/soundmate`)** | Spring Boot 3.5.7, PostgreSQL, Firebase Admin. 피해 가구 탐색, 주간 리포트, 공지·경고 API 제공. |
| **모바일/웹 앱 (`soundmate-frontend`)** | Expo Router 기반 React Native. 홈/찌르기/리포트/이벤트/공지 탭과 푸시 알림 UX. |
| **ML 파이프라인 (`soundmate-ml`)** | TensorFlow/Librosa 학습 스크립트로 라벨링된 데이터를 학습하고 모델을 FastAPI에 배포. |

```
라즈베리파이 센서 → FastAPI 추론 → 백엔드 DB/비즈니스 로직 → Expo 앱 푸시/UI
```

## 서비스 경험 하이라이트
- **실시간 소음 타임라인**: 세대별 이벤트를 시간 축으로 시각화해 “언제, 어떤 소리”인지 명확히 보여줍니다.
- **AI 기반 피해자 추천**: 소리가 들린 방향과 세대 구조를 고려한 `victim-search` 로직으로 억울한 오탐을 줄입니다.
- **대화형 경고 UX**: “찌르기” 카드에서 메시지를 작성하면 상대 세대의 앱·웹에 푸시로 전달됩니다.
- **주간 리포트 스토리텔링**: GMS OpenAI Proxy를 통해 주간 소음 상황을 문장으로 요약해 쉬운 이해를 돕습니다.
- **라이트한 관리자 도구**: 공지 작성, 소음 캠페인 공유, 통계 확인을 하나의 앱에서 처리합니다.

## 기술 스택 & IoT
- **IoT**: Raspberry Pi OS, Python, ALSA 기반 사운드 캡처, FastAPI 업로드 스크립트.
- **Backend**: Java 17, Spring Boot 3.5.7, Spring Data JPA, Firebase Admin SDK, PostgreSQL.
- **AI Server**: Python 3.10, FastAPI, Uvicorn, TensorFlow Hub(YAMNet), custom Keras 헤드.
- **Frontend**: Expo SDK 54, React Native 0.81.5, TypeScript, Expo Router, Expo Notifications.
- **ML Pipeline**: Conda, TensorFlow ≥2.17, Librosa, 모델 산출물 `models/*.h5`.
- **Infra**: Jenkins CI/CD, Docker, Firebase Cloud Messaging, GMS OpenAI Proxy.

## 디렉터리 개요
```
S13P31B106/
├── backend/soundmate      # Spring Boot 서비스
├── soundmate-frontend     # Expo/React Native/Web 클라이언트
├── soundmate             # FastAPI 기반 AI 추론 서버
├── soundmate-ml          # TensorFlow 학습 파이프라인
├── exec/README.md        # 배포·운영 가이드
└── Jenkinsfile           # 백엔드 CI/CD 정의
```

## 빠르게 체험하기
> DB(PostgreSQL)와 AI 모델(`models/best_val_loss.h5`, `labels.txt`)이 준비되어 있다고 가정합니다.

1. **백엔드**
   ```bash
   cd backend/soundmate
   ./gradlew clean bootJar
   java -jar build/libs/*.jar          # or docker build/run
   ```
2. **AI 추론 서버**
   ```bash
   cd soundmate
   pip install -r requirements.txt     # 혹은 poetry install
   uvicorn app.main:app --host 0.0.0.0 --port 34210
   ```
3. **클라이언트**
   ```bash
   cd soundmate-frontend
   npm install
   npx expo start                      # web/android/ios
   ```
4. **라즈베리파이 업로더(예시)**
   ```bash
   python edge/upload_noise.py --api http://<AI_SERVER>/api/ai/noise-classify --device <roomId>
   ```

## 참고 정보
- `exec/README.md`: Jenkins 파이프라인, 환경 변수, 운영 시나리오, TODO 항목 정리.
- `soundmate-ml`: 새 데이터셋으로 재학습 시 참고.

> 서비스 철학이나 스토리텔링을 강화하고 싶다면 사용자 후기를 추가하거나 시연 영상 링크를 첨부해 주세요. IoT 설치 사진, 앱 UI 캡처를 포함하면 소개 자료로 활용하기 좋습니다.
