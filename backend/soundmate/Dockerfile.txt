FROM eclipse-temurin:17-jre
ENV TZ=Asia/Seoul
RUN useradd -m app
USER app
WORKDIR /app
ARG JAR_FILE=backend/soundmate/build/libs/*.jar
COPY ${JAR_FILE} app.jar
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/app.jar"]
