pipeline {
  agent any
  options { timestamps() }
  environment {
    REGISTRY = "registry.gitlab.com" // 환경에 맞게
    IMAGE    = "registry.gitlab.com/<group>/<project>/backend"
    TAG      = "${env.BRANCH_NAME}-${env.GIT_COMMIT.take(7)}"
  }
  stages {
    stage('Checkout') { steps { checkout scm } }

    stage('Build JAR') {
      steps {
        dir('backend/soundmate') {
          sh "sed -i 's/\\r$//' gradlew || true"
          sh "chmod +x gradlew || true"
          sh "./gradlew clean bootJar -x test"
        }
      }
      post {
        success { archiveArtifacts artifacts: 'backend/soundmate/build/libs/*.jar', fingerprint: true }
      }
    }

    stage('Docker Build') {
      steps {
        sh 'docker build -t $IMAGE:$TAG -f backend/soundmate/Dockerfile .'
      }
    }

    stage('Docker Push') {
      when { expression { return env.DOCKER_USER && env.DOCKER_PASS } }
      steps {
        sh 'echo $DOCKER_PASS | docker login $REGISTRY -u $DOCKER_USER --password-stdin'
        sh 'docker push $IMAGE:$TAG'
      }
    }
  }
}
