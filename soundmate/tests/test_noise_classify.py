"""
noise_classify endpoint 테스트
"""
import io
from datetime import datetime
from unittest.mock import Mock, patch, AsyncMock
import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture
def client():
    """FastAPI 테스트 클라이언트"""
    return TestClient(app)


@pytest.fixture
def mock_model():
    """모킹된 AI 모델"""
    model = Mock()
    model.predict = Mock(return_value=[
        {"label": "발걸음", "score": 0.85},
        {"label": "대화", "score": 0.75},
        {"label": "문소리", "score": 0.60},
        {"label": "가구끄는소리", "score": 0.45},
        {"label": "물소리", "score": 0.30},
    ])
    return model


@pytest.fixture
def sample_audio_file():
    """테스트용 오디오 파일"""
    # 간단한 wav 헤더 + 더미 데이터
    audio_data = b"RIFF" + b"\x00" * 36 + b"data" + b"\x00" * 100
    return ("test.wav", io.BytesIO(audio_data), "audio/wav")


@pytest.fixture
def valid_form_data():
    """유효한 form 데이터"""
    return {
        "avg_db": 65,
        "max_db": 75,
        "start_time": "2025-11-06T14:30:00.123",
        "room_id": 101
    }


class TestNoiseClassifyEndpoint:
    """noise_classify endpoint 테스트"""

    def test_endpoint_without_model_returns_500(self, client, sample_audio_file, valid_form_data):
        """모델이 로드되지 않았을 때 500 에러 반환"""
        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=valid_form_data, files=files)
        
        assert response.status_code == 500
        assert "Model not loaded" in response.json()["detail"]

    @patch("app.main.httpx.AsyncClient")
    def test_successful_noise_classify(
        self, mock_httpx, client, mock_model, sample_audio_file, valid_form_data
    ):
        """정상적인 요청 시 성공 응답"""
        # 모델 설정
        app.state.model = mock_model

        # Mock API 응답
        mock_response1 = Mock()
        mock_response1.status_code = 201
        mock_response1.json.return_value = {"soundDataId": 1}
        
        mock_response2 = Mock()
        mock_response2.status_code = 201
        mock_response2.json.return_value = {"id": 2}

        mock_client_instance = AsyncMock()
        mock_client_instance.__aenter__.return_value = mock_client_instance
        mock_client_instance.__aexit__.return_value = None
        mock_client_instance.post.side_effect = [mock_response1, mock_response2]
        mock_httpx.return_value = mock_client_instance

        # 요청
        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=valid_form_data, files=files)

        # 검증
        assert response.status_code == 200
        result = response.json()
        assert "noise_event" in result
        assert "noise_type" in result
        assert result["noise_event"]["soundDataId"] == 1
        assert result["noise_type"]["id"] == 2

        # 모델 호출 확인
        mock_model.predict.assert_called_once()

    def test_validation_avg_db_greater_than_max_db(
        self, client, mock_model, sample_audio_file
    ):
        """avg_db가 max_db보다 클 때 422 에러"""
        app.state.model = mock_model

        invalid_data = {
            "avg_db": 80,
            "max_db": 70,  # avg_db보다 작음
            "start_time": "2025-11-06T14:30:00.123",
            "room_id": 101
        }

        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=invalid_data, files=files)

        assert response.status_code == 422
        assert "avg_db는 max_db 이하여야 합니다" in response.json()["detail"]

    def test_missing_required_field(self, client, sample_audio_file):
        """필수 필드 누락 시 422 에러"""
        incomplete_data = {
            "avg_db": 65,
            "max_db": 75,
            # start_time 누락
            "room_id": 101
        }

        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=incomplete_data, files=files)

        assert response.status_code == 422

    def test_missing_file(self, client, mock_model, valid_form_data):
        """파일 누락 시 422 에러"""
        app.state.model = mock_model

        response = client.post("/api/ai/noise-classify", data=valid_form_data)

        assert response.status_code == 422

    @patch("app.main.httpx.AsyncClient")
    def test_model_prediction_failure(
        self, mock_httpx, client, mock_model, sample_audio_file, valid_form_data
    ):
        """모델 예측 실패 시 500 에러"""
        # 모델이 예외를 발생시키도록 설정
        mock_model.predict.side_effect = Exception("Model inference failed")
        app.state.model = mock_model

        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=valid_form_data, files=files)

        assert response.status_code == 500
        assert "Model prediction failed" in response.json()["detail"]

    @patch("app.main.httpx.AsyncClient")
    def test_backend_api_connection_failure(
        self, mock_httpx, client, mock_model, sample_audio_file, valid_form_data
    ):
        """백엔드 API 연결 실패 시 502 에러"""
        app.state.model = mock_model

        # httpx가 RequestError를 발생시키도록 설정
        import httpx
        mock_client_instance = AsyncMock()
        mock_client_instance.__aenter__.return_value = mock_client_instance
        mock_client_instance.__aexit__.return_value = None
        mock_client_instance.post.side_effect = httpx.RequestError("Connection failed")
        mock_httpx.return_value = mock_client_instance

        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=valid_form_data, files=files)

        assert response.status_code == 502
        assert "Backend API 연결 실패" in response.json()["detail"]

    @patch("app.main.httpx.AsyncClient")
    def test_noise_event_api_error(
        self, mock_httpx, client, mock_model, sample_audio_file, valid_form_data
    ):
        """첫 번째 API(noise-event) 호출이 실패할 때 에러 처리"""
        app.state.model = mock_model

        # 첫 번째 API 호출이 400 에러 반환
        mock_response = Mock()
        mock_response.status_code = 400
        mock_response.text = "Bad request"

        mock_client_instance = AsyncMock()
        mock_client_instance.__aenter__.return_value = mock_client_instance
        mock_client_instance.__aexit__.return_value = None
        mock_client_instance.post.return_value = mock_response
        mock_httpx.return_value = mock_client_instance

        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=valid_form_data, files=files)

        assert response.status_code == 400
        assert "Noise event API 오류" in response.json()["detail"]

    @patch("app.main.httpx.AsyncClient")
    def test_noise_below_threshold(
        self, mock_httpx, client, mock_model, sample_audio_file, valid_form_data
    ):
        """소음이 임계값 미만일 때 204 No Content 응답 처리"""
        app.state.model = mock_model

        # 첫 번째 API가 204 No Content 반환
        mock_response = Mock()
        mock_response.status_code = 204

        mock_client_instance = AsyncMock()
        mock_client_instance.__aenter__.return_value = mock_client_instance
        mock_client_instance.__aexit__.return_value = None
        mock_client_instance.post.return_value = mock_response
        mock_httpx.return_value = mock_client_instance

        files = {"file": sample_audio_file}
        response = client.post("/api/ai/noise-classify", data=valid_form_data, files=files)

        assert response.status_code == 200
        result = response.json()
        assert "message" in result
        assert "임계값 미만" in result["message"]

    # @patch("app.main.httpx.AsyncClient")
    # def test_payload_structure(
    #     self, mock_httpx, client, mock_model, sample_audio_file, valid_form_data, capsys
    # ):
    #     """payload 구조 확인"""
    #     app.state.model = mock_model

    #     # Mock API 응답
    #     mock_response1 = Mock()
    #     mock_response1.status_code = 201
    #     mock_response1.json.return_value = {"soundDataId": 1}
        
    #     mock_response2 = Mock()
    #     mock_response2.status_code = 201
    #     mock_response2.json.return_value = {"id": 2}

    #     mock_client_instance = AsyncMock()
    #     mock_client_instance.__aenter__.return_value = mock_client_instance
    #     mock_client_instance.__aexit__.return_value = None
    #     mock_client_instance.post.side_effect = [mock_response1, mock_response2]
    #     mock_httpx.return_value = mock_client_instance

    #     files = {"file": sample_audio_file}
    #     response = client.post("/api/ai/noise-classify", data=valid_form_data, files=files)

    #     # 출력 캡처
    #     captured = capsys.readouterr()
        
    #     # payload가 출력되었는지 확인
    #     assert "noise_event_payload:" in captured.out
    #     assert "noise_type_payload:" in captured.out
    #     assert "avg_db" in captured.out
    #     assert "classifications" in captured.out


class TestHealthCheck:
    """health check endpoint 테스트"""

    def test_health_check(self, client):
        """헬스체크 정상 작동"""
        response = client.get("/health")
        
        assert response.status_code == 200
        assert response.json() == {"status": "healthy"}


class TestNoiseClassifyResponse:
    """NoiseClassifyResponse 스키마 테스트"""

    def test_response_without_end_time(self):
        """end_time이 없어야 함"""
        from app.schemas.noise_classify import NoiseClassifyResponse
        
        data = {
            "avg_db": 65,
            "max_db": 75,
            "started_at": datetime(2025, 11, 6, 14, 30, 0, 123000),
            "room_id": 101
        }
        
        response = NoiseClassifyResponse(**data)
        
        assert response.avg_db == 65
        assert response.max_db == 75
        assert response.room_id == 101
        assert hasattr(response, "started_at")
        assert not hasattr(response, "end_time")

    def test_response_serialization_to_camelcase(self):
        """Spring Backend로 전송 시 camelCase로 변환되는지 확인"""
        from app.schemas.noise_classify import NoiseClassifyResponse
        
        response = NoiseClassifyResponse(
            avg_db=65,
            max_db=75,
            started_at=datetime(2025, 11, 6, 14, 30, 0, 123000),
            room_id=101
        )
        
        # by_alias=True로 직렬화 시 camelCase
        serialized = response.model_dump(mode='json', by_alias=True)
        
        assert "roomId" in serialized
        assert "startedAt" in serialized
        assert "avgDb" in serialized
        assert "maxDb" in serialized
        assert serialized["roomId"] == 101
        assert serialized["avgDb"] == 65
        assert serialized["maxDb"] == 75


class TestNoiseClassification:
    """NoiseClassification 스키마 테스트"""

    def test_classification_structure(self):
        """분류 결과 구조 확인"""
        from app.schemas.noise_classify import NoiseClassification
        
        classification = NoiseClassification(label="발걸음", score=0.85)
        
        assert classification.label == "발걸음"
        assert classification.score == 0.85
        assert 0 <= classification.score <= 1

    def test_classification_score_validation(self):
        """score 범위 검증"""
        from app.schemas.noise_classify import NoiseClassification
        from pydantic import ValidationError
        
        # 유효한 범위
        valid_classification = NoiseClassification(label="발걸음", score=0.5)
        assert valid_classification.score == 0.5
        
        # 유효하지 않은 범위 (0-1 벗어남)
        with pytest.raises(ValidationError):
            NoiseClassification(label="발걸음", score=1.5)
        
        with pytest.raises(ValidationError):
            NoiseClassification(label="발걸음", score=-0.1)

    def test_classification_to_spring_format(self):
        """Spring Backend 형식으로 변환 테스트"""
        from app.schemas.noise_classify import NoiseClassification
        
        classification = NoiseClassification(label="발걸음", score=0.8543)
        spring_format = classification.to_spring_format()
        
        # type과 predictedValue 필드 확인
        assert "type" in spring_format
        assert "predictedValue" in spring_format
        assert spring_format["type"] == "발걸음"
        
        # score(0~1) → predictedValue(0~100%)
        assert spring_format["predictedValue"] == 85.43
        
        # 0% 테스트
        classification_zero = NoiseClassification(label="테스트", score=0.0)
        assert classification_zero.to_spring_format()["predictedValue"] == 0.0
        
        # 100% 테스트
        classification_full = NoiseClassification(label="테스트", score=1.0)
        assert classification_full.to_spring_format()["predictedValue"] == 100.0

