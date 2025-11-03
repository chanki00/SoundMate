pipeline {
    agent any

    environment {
        IMAGE_NAME = "soundmate-backend"
        CONTAINER_NAME = "soundmate-backend"
    }

    stages {
        stage('Checkout') {
            steps {
                echo "📦 소스코드 체크아웃"
                checkout scm
            }
        }

        stage('Build') {
            steps {
                echo "⚙️ Gradle 빌드"
                dir('backend') {
                    sh './gradlew clean build -x test'
                }
            }
        }

        stage('Docker Build & Run') {
            steps {
                echo "🐳 Docker 이미지 빌드 및 실행"
                sh '''
                docker build -t ${IMAGE_NAME}:latest ./backend
                docker stop ${CONTAINER_NAME} || true
                docker rm ${CONTAINER_NAME} || true
                docker run -d --name ${CONTAINER_NAME} -p 8080:8080 ${IMAGE_NAME}:latest
                '''
            }
        }
    }

    post {
        success {
            echo "✅ CI/CD 성공"
        }
        failure {
            echo "❌ 빌드 실패"
        }
    }
}
