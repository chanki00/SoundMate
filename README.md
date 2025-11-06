# Noise Trigger Recorder (Client)

라즈베리파이/PC에서 **70 dB 이상 이벤트**를 감지해 **WAV 파일과 메타데이터**를 처리하는 클라이언트입니다.

* `trigger_record_local.py` : **로컬 테스트용** (콘솔 출력/저장만 확인)
* `trigger_record.py` : **서버 전송용** (이벤트 종료 시 서버로 업로드 + 로컬 저장)

---

## 1) 설치 & 실행

### (1) 코드 받기

```powershell
git pull
```

### (2) 가상환경 활성화

```powershell
.\venv\Scripts\activate
```

> (처음 세팅 시) 가상환경 생성 → `python -m venv venv`

### (3) 필수 패키지 설치

```powershell
pip install -r requirements.txt
```

> `requests`, `sounddevice`, `soundfile`, `numpy` 등이 필요합니다.

---

## 2) 실행 모드

### A. 로컬 테스트 (콘솔 출력 확인)

```powershell
python trigger_record_local.py
```

* 콘솔에 `est.SPL: ... state=TRIG/IDLE`가 주기적으로 표시됩니다.
* 이벤트가 끝나면 **[CLIP INFO]** 로그와 함께 `clips/clip_YYYYMMDD_...wav` 파일이 생성됩니다.
* **서버 전송은 하지 않습니다.**

### B. 서버 전송 모드

```powershell
# 환경변수(예시): AI팀이 제공하는 값으로 변경
set NOISE_API_ENDPOINT=http://<AI서버>:<포트>/<경로>
set INGEST_API_KEY=<옵션:서버에서 요구 시>
set ROOM_ID=101

python trigger_record.py
```

* 이벤트 종료 시 **multipart/form-data**로 서버에 업로드합니다.
* 업로드 성공/실패와 관계없이 **로컬 파일은 항상 저장**됩니다.
* 서버 미가동/에러 시: `clips/failed/` 폴더에 **재전송용 사본**이 생성됩니다.

---

## 3) 파일 저장 정책

| 상황        | 저장 경로                     | 설명                          |
| --------- | ------------------------- | --------------------------- |
| 모든 이벤트    | `clips/clip_*.wav`        | 이벤트가 끝나면 항상 저장              |
| 서버 업로드 실패 | `clips/failed/clip_*.wav` | 업로드 실패 시 복사본을 추가로 저장(재전송 큐) |

> 기본 정책은 **안전 우선(항상 저장)**입니다. 저장공간 절약이 필요하면 업로드 성공 시 원본을 삭제하도록 변경할 수 있습니다(개발자 옵션).

---

## 4) Git 커밋 전 정리(중요)

실행 중 생성된 WAV 등 **실측 데이터는 저장소에 올리지 마세요.**
커밋 전 아래 파일들을 **삭제 또는 무시(.gitignore)** 하세요.

### (1) 빠른 정리 명령

```powershell
# 일반 저장본
del .\clips\clip_*.wav
# 실패 큐 저장본
del .\clips\failed\clip_*.wav
```

### (2) .gitignore 예시

```
# 오디오 결과물
clips/
!clips/.gitkeep

# 가상환경
venv/

# OS/IDE 잡파일
.DS_Store
Thumbs.db
.idea/
.vscode/
```

> `clips/` 폴더를 통째로 무시하고 싶다면 위처럼 설정하세요.
> 폴더 자체는 보존하고 싶으면 `clips/.gitkeep` 파일을 만들어 두세요.

---

## 5) 환경변수 정리

* `NOISE_API_ENDPOINT` : 서버 수신 URL (예: `http://ai-server:8000/api/noise-events`)
* `INGEST_API_KEY` : 옵션. 서버가 토큰을 요구할 때만 설정
* `ROOM_ID` : 수집 장치(세대/호수 등) 식별자 (정수)

> AI팀 FastAPI 스펙(예시):
> `file: UploadFile`, `avg_db: int`, `max_db: int`, `start_time: datetime`, `room_id: int`
> → 클라이언트는 이벤트 종료 시점에 평균/최대 dB와 시작 시간, room_id, WAV를 업로드합니다.

---

## 6) 자주 묻는 질문

**Q. 서버가 안 떠 있으면 어떻게 되나요?**
A. 업로드는 실패하고, 로그에 `[UPLOAD-ERROR]`가 찍히며 `clips/failed/`에 사본이 남습니다(정상 동작).

**Q. 마이크 장치가 없어서 입력이 안 잡혀요.**
A. OS의 기본 입력 장치가 활성화되어 있어야 합니다. 필요 시 `INPUT_DEVICE_INDEX`를 지정하세요.

**Q. 저장공간이 부족해요.**
A. 배치나 크론으로 `clips/*.wav` 주기 삭제를 걸거나, 업로드 성공 시 파일 삭제하도록 옵션을 변경하세요.

---

## 7) 라이선스 / 주의

* 녹음 파일에는 개인정보/민감 정보가 포함될 수 있습니다. 사내 보안정책을 준수하세요.
* 업로드 URL·토큰은 **환경변수**로 주입하고 저장소에 노출하지 마세요.
