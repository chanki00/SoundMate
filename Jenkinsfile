pipeline {
  agent any
  options { timestamps() }
  stages {
    stage('Webhook & Checkout') {
      steps {
        checkout scm
        sh 'echo "Webhook OK @ $(date)"'
        sh 'echo "Commit: $(git rev-parse --short HEAD)"'
        sh 'ls -al'
      }
    }
  }
}
