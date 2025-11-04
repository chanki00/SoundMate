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

              NEW_IMAGE="$DOCKERHUB_USER/$IMAGE:$LATEST_TAG"
              echo "🔎 New image: $NEW_IMAGE"

              # 0) 현재 실행 중 컨테이너 이미지 기록 (롤백용)
              CUR_IMAGE="$(docker inspect --format='{{.Config.Image}}' soundmate 2>/dev/null || true)"
              if [ -n "$CUR_IMAGE" ]; then
                echo "$CUR_IMAGE" > prev-image.txt
                echo "📌 Saved current image for rollback: $CUR_IMAGE"
              else
                : > prev-image.txt
                echo "ℹ️ No running container, nothing to save for rollback."
              fi

              # 1) 최신 이미지 pull
              docker pull "$NEW_IMAGE"

              # 2) 기존 컨테이너 종료/삭제 (idempotent)
              docker rm -f soundmate || true

              # 3) 재기동 (Firebase 키 경로 마운트 + 각종 비밀 주입)
              #    - EC2에 /keys/soundmate-firebase-key.json 가 있어야 함
              docker run -d --name soundmate \
                --network app-net \
                -p 8080:8080 \
                -e FIREBASE_CONFIG_PATH="${FIREBASE_CONFIG_PATH:-/keys/soundmate-firebase-key.json}" \
                -e GMS_KEY="$GMS_KEY" \
                -e DB_USERNAME="$DB_USERNAME" \
                -e DB_PASSWORD="$DB_PASSWORD" \
                --restart=always \
                "$NEW_IMAGE"

              # 4) 헬스체크 (최대 60초) — HTTP 우선, 실패 시 TCP 포트 개방 확인
              ok=""
              for i in $(seq 1 60); do
                if command -v curl >/dev/null 2>&1; then
                  if curl -fsS http://127.0.0.1:8080/actuator/health >/dev/null 2>&1 || \
                    curl -fsS http://127.0.0.1:8080/ >/dev/null 2>&1; then
                    ok=1; break
                  fi
                else
                  # curl 없으면 TCP 체크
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
          // 실패 시 로그 출력 + 같은 환경변수로 롤백도 해야 하므로 withCredentials 재적용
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

                # 네트워크 보장 및 DB 컨테이너 연결 보정(있으면 통과)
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

                # 롤백 후 간단 헬스체크 (최대 ~60초)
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
          sh '''
            # 선택: 디스크 청소
            docker image prune -f >/dev/null 2>&1 || true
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
