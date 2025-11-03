pipeline {
    agent any

    environment {
        REGISTRY      = "docker.io"
        IMAGE_NAME    = "yourid/soundmate-back"
        CONTAINER     = "soundmate-backend"
        APP_NET       = "app-net"
        DB_URL        = "jdbc:postgresql://postgres:5432/soundmate"
    }

    stages {
        stage('Checkout') {
            steps {
                echo "📦 소스코드 가져오기"
                checkout scm
            }
        }

        stage('Docker Build & Deploy') {
            steps {
                echo "🐳 최신 Docker 이미지 빌드 및 컨테이너 교체"
                sh '''
                echo "[1] 기존 컨테이너 종료"
                docker rm -f ${CONTAINER} || true

                echo "[2] 새 이미지 빌드"
                docker build -t ${IMAGE_NAME}:latest ./backend

                echo "[3] 새 컨테이너 실행"
                docker run -d --name ${CONTAINER} \
                  --network ${APP_NET} \
                  -e SPRING_DATASOURCE_URL="${DB_URL}" \
                  -e SPRING_DATASOURCE_USERNAME="ssafy" \
                  -e SPRING_DATASOURCE_PASSWORD="2106" \
                  -p 8080:8080 \
                  ${IMAGE_NAME}:latest
                '''
            }
        }
    }

    post {
        success { echo "✅ 배포 성공" }
        failure { echo "❌ 배포 실패" }
    }
}
