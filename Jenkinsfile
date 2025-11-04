pipeline {
  agent any
  options { timestamps() }

  environment {
    // === Docker Hub 설정 ===
    DOCKERHUB_USER = "rbtjd0312"
    REGISTRY       = "docker.io/${DOCKERHUB_USER}"
    REG_CRED_ID    = "dockerhub-credentials"

    // === 이미지/태깅 ===
    IMAGE       = "soundmate-backend"                    // Docker Hub repo 이름(소문자 권장)
    TAG         = "${env.BRANCH_NAME}-${env.GIT_COMMIT.take(7)}"   // 불변 태그
    LATEST_TAG  = "latest-${env.BRANCH_NAME}"                        // 브랜치 최신 포인터
    FULL_IMAGE  = "${REGISTRY}/${IMAGE}"
  }
  stages {
    stage('Checkout') {
      steps { checkout scm }
    }

    stage('Build JAR') {
      steps {
        dir('backend/soundmate') {
          sh 'sed -i "s/\\r$//" gradlew || true'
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

    stage('Docker Login / Tag / Push') {
      steps {
        script {
          withCredentials([usernamePassword(
            credentialsId: env.REG_CRED_ID,
            usernameVariable: 'REG_USER',
            passwordVariable: 'REG_PASS'
          )]) {
            sh '''
              echo "$REG_PASS" | docker login -u "$REG_USER" --password-stdin
            '''
          }
            sh '''
              docker tag "$IMAGE:$TAG" "$DOCKERHUB_USER/$IMAGE:$TAG"
              docker tag "$IMAGE:$TAG" "$DOCKERHUB_USER/$IMAGE:$LATEST_TAG"

              docker push "$DOCKERHUB_USER/$IMAGE:$TAG"
              docker push "$DOCKERHUB_USER/$IMAGE:$LATEST_TAG"
            '''
        }
      }
    }

    stage('Record Image Digest') {
      steps {
        script {
          def digest = sh(
            script: "docker inspect --format='{{index .RepoDigests 0}}' $FULL_IMAGE:$TAG",
            returnStdout: true
          ).trim()
          echo "Image Digest: ${digest}"
          writeFile file: 'image-digest.txt', text: "${digest}\n"
          archiveArtifacts artifacts: 'image-digest.txt', fingerprint: true
        }
      }
    }
  }

  post {
    success { echo "✅ Build & Push SUCCESS: $FULL_IMAGE:$TAG (and $LATEST_TAG)" }
    failure { echo "❌ Build/Push FAILED" }
  }
}
