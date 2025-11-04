pipeline {
  agent any
  options { timestamps() }

  environment {
    // === Docker Hub ===
    DOCKERHUB_USER = "rbtjd0312"
    REGISTRY       = "docker.io/${DOCKERHUB_USER}"
    REG_CRED_ID    = "dockerhub-credentials"

    // === 태깅 ===
    IMAGE       = "soundmate-backend"
    TAG         = "${env.BRANCH_NAME}-${env.GIT_COMMIT.take(7)}" // 불변
    LATEST_TAG  = "latest-${env.BRANCH_NAME}"                    // 브랜치 최신 포인터
    FULL_IMAGE  = "${REGISTRY}/${IMAGE}"                         // docker.io/<user>/<image>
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

    // === 여기부터 CD (로컬 배포) ===
    stage('Deploy (local)') {
      steps {
        script {
          // 1) 최신 이미지 pull (브랜치별)
          sh '''
            docker pull "$DOCKERHUB_USER/$IMAGE:$LATEST_TAG"
          '''

          // 2) 이전 컨테이너 스냅샷(옵션) — 실패해도 진행
          sh '''
            docker ps -q --filter "name=soundmate" && docker commit soundmate soundmate-backup:prev || true
          '''

          // 3) 재기동 (idemopotent)
          sh '''
            docker rm -f soundmate || true
            docker run -d --name soundmate -p 8080:8080 \
              --restart=always \
              "$DOCKERHUB_USER/$IMAGE:$LATEST_TAG"
          '''

          // 4) 헬스체크 (최대 60초)
          sh '''
            ok=""
              for i in $(seq 1 60); do
                # bash의 /dev/tcp를 이용해 TCP 연결만 확인(HTTP 응답 불필요)
                if bash -lc '>/dev/tcp/127.0.0.1/8080'; then
                  ok=1; break
                fi
                sleep 2
              done
              [ "$ok" = "1" ] || (echo "Port 8080 not accepting TCP - Healthcheck failed" && exit 1)
          ''' 
        }
      }
      post {
        failure {
          echo "⚠️ Deploy failed. Printing logs and rolling back..."
          sh '''
            # 실패 원인 파악용 로그
            docker logs --tail=200 soundmate || true

            # 이전 이미지로 롤백
            PREV_IMAGE=$(cat prev-image.txt 2>/dev/null || true)
            if [ -n "$PREV_IMAGE" ]; then
              echo "Rollback to $PREV_IMAGE"
              docker rm -f soundmate || true
              docker run -d --name soundmate -p 8080:8080 --restart=always "$PREV_IMAGE" || true
            else
              echo "No previous image recorded. Nothing to roll back to."
            fi
          '''
        }
      }
    }
  }

  post {
    success { echo "✅ Build, Push & Deploy SUCCESS: $FULL_IMAGE:$TAG (and $LATEST_TAG)" }
    failure { echo "❌ Pipeline FAILED" }
  }
}
