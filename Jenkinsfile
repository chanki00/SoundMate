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
      steps {
        checkout scm
      }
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
    stage('Deploy') {
      steps {
        script {
          withCredentials([
            string(credentialsId: 'GMS_KEY',              variable: 'GMS_KEY'),
            string(credentialsId: 'DB_USER_NAME',         variable: 'DB_USERNAME'),
            string(credentialsId: 'DB_PASSWORD',          variable: 'DB_PASSWORD'),
            string(credentialsId: 'FIREBASE_CONFIG_PATH', variable: 'FIREBASE_CONFIG_PATH')
          ]) {
            sh '''
              set -Eeuo pipefail

              : "${DOCKERHUB_USER:?DOCKERHUB_USER not set}"
              : "${IMAGE:?IMAGE not set}"
              : "${LATEST_TAG:?LATEST_TAG not set}"

              # 0) 네트워크 보장
              docker network inspect app-net >/dev/null 2>&1 || docker network create app-net

              # 1) 현재 실행 중 컨테이너 이미지 기록 (롤백용)
              CUR_IMAGE="$(docker inspect --format='{{.Config.Image}}' soundmate 2>/dev/null || true)"
              if [ -n "$CUR_IMAGE" ]; then
                echo "$CUR_IMAGE" > prev-image.txt
                echo "📌 Saved current image for rollback: $CUR_IMAGE"
              else
                : > prev-image.txt
                echo "ℹ️ No running container, nothing to save for rollback."
              fi

              # 2) 최신 이미지 pull
              NEW_IMAGE="$DOCKERHUB_USER/$IMAGE:$LATEST_TAG"
              echo "🔎 New image: $NEW_IMAGE"
              docker pull "$NEW_IMAGE"

              # 3) 기존 컨테이너 종료/삭제
              docker rm -f soundmate || true

              # 4) 재기동
              docker run -d --name soundmate \
                --network app-net \
                -p 8080:8080 \
                -v /keys:/keys:ro \
                # 실제 파일명과 일치시킵니다 (선택: 남겨야 한다면 이 값이어야 함)
                -e FIREBASE_CONFIG_PATH="/keys/serviceAccount.json" \
                # 표준 환경변수도 함께 전달 (라이브러리 기본 경로)
                -e GOOGLE_APPLICATION_CREDENTIALS="/keys/serviceAccount.json" \
                -e SPRING_DATASOURCE_URL="jdbc:postgresql://postgres:5432/soundmate" \
                -e SPRING_DATASOURCE_USERNAME="$DB_USERNAME" \
                -e SPRING_DATASOURCE_PASSWORD="$DB_PASSWORD" \
                -e GMS_KEY="$GMS_KEY" \
                --restart=always \
                "$NEW_IMAGE"

              # 5) 헬스체크 (최대 60초)
              ok=""
              for i in $(seq 1 60); do
                if command -v curl >/dev/null 2>&1; then
                  if curl -fsS http://127.0.0.1:8080/actuator/health >/dev/null 2>&1 || \
                     curl -fsS http://127.0.0.1:8080/ >/dev/null 2>&1; then
                    ok=1; break
                  fi
                else
                  if bash -lc '>/dev/tcp/127.0.0.1/8080'; then
                    ok=1; break
                  fi
                fi
                sleep 2
              done

              if [ "$ok" != "1" ]; then
                echo "❌ Healthcheck failed"
                exit 1
              fi

              echo "✅ Deploy OK"
            '''
          }
        }
      }
      post {
        failure {
          withCredentials([
            string(credentialsId: 'GMS_KEY',              variable: 'GMS_KEY'),
            string(credentialsId: 'DB_USER_NAME',         variable: 'DB_USERNAME'),
            string(credentialsId: 'DB_PASSWORD',          variable: 'DB_PASSWORD'),
            string(credentialsId: 'FIREBASE_CONFIG_PATH', variable: 'FIREBASE_CONFIG_PATH')
          ]) {
            sh '''
              set -Eeuo pipefail

              echo "⚠️ Deploy failed. Printing logs and rolling back..."
              docker logs --tail=200 soundmate || true

              PREV_IMAGE="$(cat prev-image.txt 2>/dev/null || true)"
              if [ -n "$PREV_IMAGE" ]; then
                echo "🔁 Rolling back to $PREV_IMAGE"
                docker network inspect app-net >/dev/null 2>&1 || docker network create app-net
                docker network connect app-net postgres 2>/dev/null || true

                docker rm -f soundmate || true
                docker run -d --name soundmate \
                  --network app-net \
                  -p 8080:8080 \
                  -v /keys:/keys:ro \
                  -e FIREBASE_CONFIG_PATH="${FIREBASE_CONFIG_PATH:-/keys/soundmate-firebase-key.json}" \
                  -e SPRING_DATASOURCE_URL="${DB_URL:-jdbc:postgresql://postgres:5432/soundmate}" \
                  -e SPRING_DATASOURCE_USERNAME="$DB_USERNAME" \
                  -e SPRING_DATASOURCE_PASSWORD="$DB_PASSWORD" \
                  -e GMS_KEY="$GMS_KEY" \
                  --restart=always \
                  "$PREV_IMAGE" || true

                # 간단 헬스체크
                if command -v curl >/dev/null 2>&1; then
                  ok=""
                  for i in $(seq 1 30); do
                    curl -fsS http://127.0.0.1:8080/actuator/health >/dev/null 2>&1 && { ok=1; break; }
                    sleep 2
                  done
                  if [ -n "$ok" ]; then
                    echo "✅ Rolled back successfully."
                  else
                    echo "❗ Rolled back but healthcheck still failing."
                  fi
                fi
              else
                echo "ℹ️ No previous image recorded. Nothing to roll back to."
              fi
            '''
          }
        }
        success {
          sh 'docker image prune -f >/dev/null 2>&1 || true'
        }
      }
    }
  }

  post {
    success {
      echo "✅ Build, Push & Deploy SUCCESS: $FULL_IMAGE:$TAG (and $LATEST_TAG)"
    }
    failure {
      echo "❌ Pipeline FAILED"
    }
  }
}
