FROM node:24-bookworm-slim AS speech
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl cmake g++ make && rm -rf /var/lib/apt/lists/*
WORKDIR /build
RUN curl -fLsS --retry 3 https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v1.8.2 | tar -xz --strip-components=1 && \
    cmake -B out -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DWHISPER_BUILD_TESTS=OFF && \
    cmake --build out --target whisper-cli -j 4
RUN curl -fLsS --retry 3 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin' -o /model.bin && \
    echo 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb  /model.bin' | sha256sum -c -

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 espeak-ng && rm -rf /var/lib/apt/lists/* && mkdir -p /app/data && chown node:node /app/data
COPY --from=speech /build/out/bin/whisper-cli /usr/local/bin/
COPY --from=speech /model.bin /opt/asha-model.bin
COPY --from=speech /build/LICENSE /opt/whisper-cpp-LICENSE
ENV TZ=Asia/Kolkata
WORKDIR /app
COPY app/ ./
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
