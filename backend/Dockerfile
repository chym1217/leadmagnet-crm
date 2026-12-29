FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY gradlew build.gradle settings.gradle ./
COPY gradle gradle
# 소스만 바뀌었을 때 라이브러리를 다시 받지 않도록 먼저 실행
RUN ./gradlew dependencies --no-daemon -q > /dev/null
COPY src src
RUN ./gradlew bootJar --no-daemon -q && mv build/libs/*.jar app.jar

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN adduser -S app
COPY --from=build /app/app.jar .
USER app
EXPOSE 8090
CMD ["java", "-jar", "app.jar"]
