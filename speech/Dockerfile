FROM node:24-bookworm-slim AS speech
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl cmake g++ make && rm -rf /var/lib/apt/lists/*
WORKDIR /build
RUN curl -fLsS --retry 3 https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v1.8.2 | tar -xz --strip-components=1 && \
    cmake -B out -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DGGML_AVX2=OFF -DGGML_FMA=OFF -DGGML_F16C=OFF -DGGML_AVX=OFF -DWHISPER_BUILD_TESTS=OFF && \
    cmake --build out --target whisper-cli -j 4

FROM scratch AS binary
COPY --from=speech /build/out/bin/whisper-cli /whisper-cli
COPY --from=speech /build/LICENSE /LICENSE
