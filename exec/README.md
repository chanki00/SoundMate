# SoundMate Exec 가이드

## 0. 개요
- 모놀리식 Spring Boot 백엔드(`backend/soundmate`), Expo 기반 하이브리드 앱(`soundmate-frontend`), FastAPI 서버(`soundmate`)와 모델 학습 파이프라인(`soundmate-ml`)로 구성되어 있습니다.
- 기본 데이터베이스는 PostgreSQL(`jdbc:postgresql://postgres:5432/soundmate`, 계정 `soundmate/ssafyb1069900`)이며, `data.sql`에 샘플 시드가 제공됩니다.
- Jenkinsfile이 제공하는 파이프라인(Gradle → Docker → Docker Hub → 단일 컨테이너 배포)이 CI/CD 기본 흐름입니다.
- Firebase Cloud Messaging, GMS OpenAI Proxy, TensorFlow Hub(YAMNet) 등 외부 서비스에 의존하므로 각 키/설정을 GitLab 클론 직후 점검해야 합니다.

## 1. GitLab 소스 클론 이후 빌드/배포 가이드

### 1.0 프로젝트 구성 요약
| 디렉터리 | 설명 | 빌드 산출물/포트 |
| --- | --- | --- |
| `backend/soundmate` | Spring Boot 3.5.7 + JPA + Firebase Admin. WAS는 내장 Tomcat(8080). | `build/libs/*.jar`, Docker 이미지 `soundmate-backend` |
| `soundmate` | FastAPI 0.115 + TensorFlow 기반 AI 추론 서버. | `uvicorn app.main:app` (기본 34210) |
| `soundmate-frontend` | Expo Router 기반 React Native/웹 앱. Android `com.leejeongyeon.soundmate`. | Expo Dev Server / `expo export` 산출물 |
| `soundmate-ml` | TensorFlow/Librosa 학습 스크립트(`ml/learn*.py`). | `models/*.h5`, `models/labels.txt` (FastAPI에서 사용) |
| `Jenkinsfile` | 백엔드 전용 CI/CD 파이프라인 (Docker Hub `rbtjd0312/soundmate-backend`). | - |

### 1.1 사용 스택/버전/IDE
| 대상 | 언어/런타임/빌드 | 웹서버·WAS | IDE/도구 |
| --- | --- | --- | --- |
| 백엔드 (`backend/soundmate`) | Java 17 (Temurin 17-jre), Gradle 8.14.3 Wrapper, Spring Boot 3.5.7 | 내장 Tomcat 10.1.x (8080) | TODO(IntelliJ IDEA 또는 VS Code 등 팀 표준 IDE 버전 기입) |
| AI 추론 (`soundmate`) | Python 3.10-slim 이미지(소스상 Poetry 3.9 호환), FastAPI 0.115, Uvicorn 0.32 | uvicorn (34210) | TODO(PyCharm/VS Code 버전 기입) |
| 모바일/웹 앱 (`soundmate-frontend`) | Node.js ≥18 (Expo SDK 54, React Native 0.81.5), npm 10+/yarn, Expo CLI ≥ 10, EAS CLI ≥ 16.24.1 | Expo Dev Server / Static Export | TODO(Android Studio & Xcode 버전 기입) |
| ML 학습 (`soundmate-ml`) | Python 3.12 Conda env (`environment.yml`), TensorFlow ≥2.17, Librosa ≥0.10 | - | TODO(GPU/쿠다 드라이버 버전 기입) |
| CI/CD | Jenkins + Docker 24.x, Docker Hub Registry | Docker runtime (app-net) | Jenkins 에이전트 OS/버전 기입 필요 |

### 1.2 빌드 및 환경 변수

#### 백엔드 (Spring Boot)
```bash
cd backend/soundmate
./gradlew clean bootJar       # 테스트 포함
./gradlew clean bootJar -x test
```
- Docker 빌드: `docker build -t soundmate-backend:local -f backend/soundmate/Dockerfile .`
- 필수 환경 변수
  | 변수 | 용도 |
  | --- | --- |
  | `SPRING_DATASOURCE_URL` | 기본은 `jdbc:postgresql://postgres:5432/soundmate`. Jenkins 배포 시 컨테이너 이름 `postgres`가 필요합니다. |
  | `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` | 기본 계정 `soundmate/ssafyb1069900`는 개발용. 운영 비밀번호는 Secrets로 교체. |
  | `GMS_KEY`, `GMS_URL` | `ReportService`에서 GMS OpenAI Proxy(`https://gms.ssafy.io/gmsapi/`) 호출 시 사용. URL은 비워두면 기본값 사용. |
  | `FIREBASE_CONFIG_PATH` | Firebase Admin SDK 서비스 계정 JSON 경로. Jenkins 배포 스크립트는 `/keys/serviceAccount.json`을 마운트합니다. |
  | `GOOGLE_APPLICATION_CREDENTIALS` | Firebase Admin에서 자동 사용. Jenkins 예시: `/keys/serviceAccount.json`. |
  | `APP_REGISTRATION_JWT_SECRET` | 단말 등록 토큰 검증 키 (FCM 단말 등록 API에서 사용). |
  | `GMS_OPENAI_TIMEOUT` 등 추가 프로퍼티가 필요하면 `application.properties`에 정의 후 주입. |
- `spring.jpa.hibernate.ddl-auto=update`, `spring.sql.init.mode=always`라 배포 시 샘플 시드가 삽입됩니다. 운영에서 시드를 끄려면 `spring.sql.init.mode=never`.

#### AI 추론 서버 (`soundmate`)
```bash
cd soundmate
poetry install --with dev    # Poetry 사용 시
uvicorn app.main:app --host 0.0.0.0 --port 34210
```
- Docker: `docker build -t soundmate-ai:local soundmate` 후 `docker run -d --gpus all -p 34210:34210 soundmate-ai:local`.
- 주요 환경 변수 (모두 `NOISE_` prefix)
  | 변수 | 기본값 | 설명 |
  | --- | --- | --- |
  | `NOISE_ALLOWED_ORIGINS` | `["*"]` | CORS 허용 오리진. 운영 시 도메인으로 한정. |
  | `NOISE_CLASSIFIER_PATH` | `./models/best_val_loss.h5` | 학습된 Keras 헤드. |
  | `NOISE_LABELS_PATH` | `./models/labels.txt` | 레이블 텍스트. |
  | `NOISE_USE_MEAN_STD` | `False` (또는 `models/config.json` 값) | 임베딩 집계 방식. |
  | `NOISE_BE_BASE_URL` | `https://k13b106.p.ssafy.io` | 백엔드 `victim-search` API URL. |
  | `NOISE_TARGET_SR`, `NOISE_YAMNET_URL` | `16000`, `https://tfhub.dev/google/yamnet/1` | 오디오 리샘플/모델 경로. |
- 엔드포인트: `/api/ai/noise-classify`, `/api/ai/victim-check`, `/health`.

#### 모바일/웹 앱 (`soundmate-frontend`)
```bash
cd soundmate-frontend
npm install          # 또는 yarn
npm run start        # 터널링 필요 시 `EXPO_NO_RING=1` 등 설정
```
- Expo/EAS 설정: `eas.json`(development/preview/production profiles), `app.json`(`owner`: `soundmate`, Android 패키지 `com.leejeongyeon.soundmate`, `extra.eas.projectId=20472a9a-69ba-4e8a-82d8-9fc68bc614a1`).
- 필수 `.env` (Expo는 `app.config.js` 대신 `process.env.EXPO_PUBLIC_*`)
  | 변수 | 설명 |
  | --- | --- |
  | `EXPO_PUBLIC_API_BASE_URL` | REST 백엔드 origin (기본 `https://k13b106.p.ssafy.io`). `/api`는 붙이지 않습니다. |
  | `EXPO_PUBLIC_FIREBASE_API_KEY`, `..._AUTH_DOMAIN`, `..._PROJECT_ID`, `..._STORAGE_BUCKET`, `..._MESSAGING_SENDER_ID`, `..._APP_ID` | `src/lib/firebaseWebPush.js`에서 사용. `public/firebase-messaging-sw.js`와 동일해야 Web Push 정상 동작. |
  | `EXPO_PUBLIC_VAPID_PUBLIC_KEY` | Firebase Cloud Messaging Web Push 공개키. Expo 웹과 서비스워커 둘 다 사용. |
  | 필요 시 `EXPO_PUBLIC_VAPID_PRIVATE_KEY` 등 비공개 키는 서버 사이드에만 보관. |
- Android FCM 용 `google-services.json`이 루트에 포함되어 있으며, 패키지/키 변경 시 교체 필요.
- Web Push: `public/firebase-messaging-sw.js`가 도메인 루트(`/firebase-messaging-sw.js`)에서 서빙되어야 하며, Firebase config가 하드코딩되어 있음 → 새 프로젝트로 옮길 때 반드시 수정.

#### ML 학습 (`soundmate-ml`)
```bash
cd soundmate-ml
conda env create -f environment.yml   # python=3.12
conda activate soundmate-ml
python ml/learn.py                    # /data/DL_data 기준 경로에서 학습
```
- 학습 결과(`best_val_loss.h5`, `labels.txt`, `config.json`)를 `soundmate/models/`에 복사하면 FastAPI가 부팅 시 자동 로드합니다.
- `ml/learn2.py`, `eval.py` 등은 동일 ROOT(`/data/DL_data/Training`, `/Validation`) 구조를 가정하므로 경로를 맞춰야 합니다.

#### Jenkins 파이프라인
- `./gradlew clean bootJar -x test` → `docker build -t soundmate-backend:$TAG`.
- `docker login` 후 `${DOCKERHUB_USER}/soundmate-backend:$TAG`와 `latest-${BRANCH}`로 push.
- 배포 단계에서 `docker network create app-net`, 컨테이너 이름 `soundmate`, 포트 `8080:8080`, `/keys` 볼륨, Postgres 컨테이너 `postgres`에 의존합니다.
- Jenkins Credentials:
  - `dockerhub-credentials` (Docker Hub 계정)
  - `GMS_KEY`, `DB_USER_NAME`, `DB_PASSWORD`, `FIREBASE_CONFIG_PATH`, `APP_REGISTRATION_JWT_SECRET`
- 실패 시 `prev-image.txt`로 롤백, `docker logs` 출력 후 이전 이미지 재기동.

### 1.3 배포 시 특이사항
- **네트워크**: 백엔드 컨테이너는 `app-net` 내부에서 `postgres` 호스트명을 사용하므로 동일 네트워크에 Postgres 컨테이너가 선행 실행되어 있어야 합니다. 필요 시 `docker network connect app-net postgres`.
- **Firebase 키**: `/keys/serviceAccount.json` 파일이 호스트에 존재해야 하며 Jenkins 배포 스크립트가 읽기 전용으로 마운트합니다. 경로 변경 시 `Jenkinsfile`과 `FIREBASE_CONFIG_PATH` 값을 같이 수정하세요.
- **AI 추론 서버**: `soundmate/Dockerfile`은 멀티스테이지 이미지(기본 python:3.10-slim)를 사용하며 GPU 관련 `LD_LIBRARY_PATH` 주석이 포함되어 있습니다. NVIDIA GPU가 필요한 경우 `--gpus all` 옵션과 CUDA 라이브러리 마운트가 필요합니다.
- **Expo Web Push**: 서비스 워커는 반드시 최상위 경로에서 200 응답을 주어야 하며 HTTPS 도메인/유효한 VAPID 키가 필수입니다. `app/index.js`에 Firebase config가 임시 값으로 남아 있으므로 운영 키로 교체해야 합니다.
- **FCM 토큰 발급**: `app/household-register.js`와 `src/api/userToken.js`는 실제 단말 환경을 기대합니다. 브라우저 테스트 시 CORS 에러가 발생할 수 있어 서버 CORS 또는 Expo Dev Client를 사용해야 합니다.
- **샘플 데이터 주입**: `spring.sql.init.mode=always`로 설정되어 있으므로 운영 DB에선 `SPRING_SQL_INIT_MODE=never`로 덮어써야 불필요한 시드가 들어가지 않습니다.
- **보고서/AI 백엔드 연동**: FastAPI 서버가 백엔드 `/api/sound/victim-search`로 핑거프린트를 POST 하므로, 두 서비스 간 TLS/네트워크 접근이 가능해야 합니다. `NOISE_BE_BASE_URL`로 조정합니다.

### 1.4 DB 접속 정보 및 주요 프로퍼티 파일
| 파일 경로 | 내용 | 비고 |
| --- | --- | --- |
| `backend/soundmate/src/main/resources/application.properties` | PostgreSQL URL/계정, Hibernate 옵션, GMS/Firebase/Registration JWT 등의 프로퍼티. | 운영 비밀번호/키는 환경 변수로 덮어써야 함. |
| `backend/soundmate/src/main/resources/data.sql` | `room`, `sound_data`, `sound_type`, `sting_list` 등 테스트 데이터. | `spring.sql.init.mode` 활성화 시 자동 삽입. |
| `Jenkinsfile` | Docker Hub 태깅, 배포 시 `SPRING_DATASOURCE_*`, `FIREBASE_CONFIG_PATH`, `GMS_KEY` 등 주입. | 파일 내 credentials id 확인 필수. |
| `soundmate/app/core/config.py` | `NOISE_` prefix 환경 변수 정의 (`BE_BASE_URL`, 모델 경로 등). | FastAPI/AI 서버 설정. |
| `soundmate/app/main.py` | 백엔드 호출 URL(`BE_BASE_URL`), `/api/ai/*` 엔드포인트 구현. | 백엔드 연결 정보 변경 시 동시 수정. |
| `soundmate/models/config.json` | 학습 하이퍼파라미터 (`USE_MEAN_STD`, `AUGMENT` 등) 기록. | 새 모델 배포 시 갱신. |
| `soundmate-frontend/src/api/axiosInstance.js` | `EXPO_PUBLIC_API_BASE_URL` 사용. 디폴트 `https://k13b106.p.ssafy.io`. | 프런트/백엔드 URL 싱크 확인. |
| `soundmate-frontend/src/lib/firebaseWebPush.js`, `public/firebase-messaging-sw.js` | Firebase Web Push 설정과 VAPID 키. | 실제 키로 교체 필요. |
| `soundmate-frontend/google-services.json` | Android FCM/Analytics 설정. | 새 Firebase 프로젝트 사용 시 업데이트. |

## 2. 외부 서비스 가입/활용 정보
| 서비스 | 사용 위치 | 필요 정보/파일 | 설정 방법 |
| --- | --- | --- | --- |
| **Firebase Cloud Messaging** | 백엔드(Firebase Admin), RN 앱(Expo Notifications), 웹(Service Worker) | 서비스 계정 JSON (`/keys/serviceAccount.json`), Android `google-services.json`, Firebase Web config, VAPID 공개키 | Firebase 콘솔에서 프로젝트 생성 → 서비스 계정 키 발급 → `/keys`에 저장 → `FIREBASE_CONFIG_PATH`와 Expo env, `public/firebase-messaging-sw.js` 수정. |
| **GMS OpenAI Proxy** | 백엔드 `ReportService` 에서 주간 리포트 요약 생성 시 호출 | `GMS_KEY`, 사용자별 Proxy URL (기본 `https://gms.ssafy.io/gmsapi/`) | Jenkins Credentials 또는 서버 환경 변수로 등록. |
| **TensorFlow Hub (YAMNet)** | FastAPI 추론, ML 학습 | 네트워크 아웃바운드 → `https://tfhub.dev/google/yamnet/1` | 폐쇄망이라면 사전 다운로드 후 `NOISE_YAMNET_URL`/`MODEL_URL`을 사내 경로로 변경. |
| **Expo/EAS** | 모바일 빌드·OTA | Expo 계정 `soundmate`, `projectId=20472a9a-69ba-4e8a-82d8-9fc68bc614a1`, Apple/Google 스토어 계정 | `eas login` 후 `eas build --profile production`. 앱 아이콘/패키지 등은 `app.json` 참고. |
| **FCM Web Push (VAPID)** | `app/index.js`, `src/lib/firebaseWebPush.js` | `EXPO_PUBLIC_VAPID_PUBLIC_KEY` (Firebase 콘솔 → Cloud Messaging → Web Push 인증서) | Expo `.env`에 넣고 서비스워커에도 동일 값 반영. 비공개 키는 백엔드 보관. |
| **Expo Push (native)** | `src/api/userToken.js`에서 `expo-notifications` 사용 | Expo Push 토큰(디바이스별), Notification Channel 설정 | 실제 단말에서 `Notifications.getExpoPushTokenAsync` 호출 가능하도록 Expo Dev Client/빌드 필요. |

## 3. DB 덤프 최신본
- 현재 레포지토리에 `.sql` 덤프 파일은 포함되어 있지 않습니다. 최신 스냅샷을 `exec/db/soundmate_latest.sql` (경로는 필요 시 변경)로 관리하고 Git LFS/사내 스토리지에 올려주세요.
- 권장 덤프 명령 (컨테이너 내부에서 실행):
  ```bash
  pg_dump -h postgres -U soundmate -d soundmate -F c -f /backup/soundmate_$(date +%Y%m%d).dump
  ```
- README 업데이트 시 `작성일: TODO(최신 덤프 반영 날짜)` 형태로 날짜와 저장 위치를 명기해 주세요.

## 4. 시연 시나리오
1. **단말 등록 (`/household-register`)**  
   - 입주민이 앱을 실행하고 호수를 입력하면 `POST /api/room/user-token/issue`로 등록 코드(8자리)를 발급합니다.  
   - 발급 후 code 입력 및 FCM 토큰 확보(`expo-notifications` → Firebase) → `POST /api/room/user-token/register` 호출.  
   - 성공 시 AsyncStorage에 `building/unit/code/roomId` 저장 → 홈으로 리다이렉트.
2. **홈 화면 안내 (`/(tabs)/home`)**  
   - 동/호 표시(`useUnitStore`).  
   - 4개의 주요 기능 카드(찌르기, 주간 리포트, 내 소리 이벤트, 공지)로 이동.
3. **찌르기(경고) 발송 (`/(tabs)/sting`)**  
   - `GET /api/noise/rank?myRoomId=...&from=HH:mm&to=HH:mm`으로 최근 1시간 소음 랭킹을 받아 카드 리스트/Expandable로 표시.  
   - 다중 선택 후 `POST /api/noise/sting`으로 `victimRoomId`, `stingerRoomId`, `avgDb`, `maxDb`, `noiseType` 전달 → 완료 모달 표시.
4. **주간 리포트 (`/(tabs)/report`)**  
   - 진입 시 `/api/report/weekly/*` API 다수 호출 (`summary-line`, `noise-type`, `avgdb`, `maxdb`, `duration`).  
   - 페이지네이션으로 “요약 → 상세 차트 → 비교” 순서 확인, SVG 그래프를 통해 나/다른 세대 비교 설명.
5. **내 소리 이벤트 (`/(tabs)/sound`)**  
   - 룸 기반 `GET /api/sound/{roomId}/noise-event?start=&end=&includeTypes=true` 호출.  
   - 상단 필터(1/3/6/12/24시간)와 날짜 라벨링 확인, 특정 카드 펼쳐서 `types` 칩 확인.
6. **공지 일정 확인 및 등록 (`/(tabs)/notice` & `/register`)**  
   - 리스트는 `GET /api/notice?roomId=` 결과를 필터(소음 레벨, 기간) 후 렌더링. 종료된 이벤트는 숨김.  
   - “공지 등록” 버튼 → `/register` 스크린에서 일정, 소음 레벨, 시간 입력 → `POST /api/notice`.  
   - 등록 후 `router.replace('/notice')`로 돌아와 새 항목 표시.  
7. **백엔드/AI 검증 (선택)**  
   - IoT 장치 또는 테스트 클라이언트가 FastAPI `/api/ai/noise-classify`에 오디오/소음 정보 업로드 → 모델 추론 후 백엔드 `/api/sound/victim-search` 호출, 피해자 탐색 결과를 확인.  
   - `/api/ai/victim-check`는 분류 없이 핑거프린트만 생성해 백엔드로 전달하는 시나리오입니다.

> IDE 버전, 운영용 DB 정보, 최신 덤프 위치 등 레포에서 확인할 수 없는 항목은 `TODO(...)`로 표기했으니 실 사용 전 팀 기준 정보로 교체해 주세요.
