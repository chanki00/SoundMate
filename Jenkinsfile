pipeline {
  agent any
  options { timestamps() }

  environment {
    IMAGE = "soundmate-backend"
    TAG   = "${env.BRANCH_NAME}-${env.GIT_COMMIT.take(7)}"
  }

  stages {
    stage('Checkout') {
      steps { checkout scm }
    }

    stage('Build JAR') {
      steps {
        dir('backend/soundmate') {
          // 수정된 부분 ↓↓↓
          sh 'sed -i "s/\r$//" gradlew || true'
          sh 'chmod +x gradlew || true'
          sh './gradlew clean bootJar -x test'
        }
      }
      post {
        success {
          archiveArtifacts artifacts: 'backend/soundmate/build/libs/*.jar', fingerprint: true
        }
      }
    }

    stage('Docker Build') {
      steps {
        sh 'docker build -t $IMAGE:$TAG -f backend/soundmate/Dockerfile .'
      }
    }
  }

  post {
    success {
      echo "✅ Build & Docker Image Creation SUCCESS: $IMAGE:$TAG"
    }
    failure {
      echo "❌ Build FAILED"
    }
  }
}
