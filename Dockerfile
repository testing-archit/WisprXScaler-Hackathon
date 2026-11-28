FROM node:24-bookworm-slim AS base
ENV TZ=Asia/Kolkata
WORKDIR /app
RUN mkdir -p /app/data && chown node:node /app/data
COPY app/ ./
USER node

FROM base AS offline
USER root
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/*
ARG TARGETARCH
COPY speech/linux-${TARGETARCH}/whisper-cli.gz /tmp/whisper-cli.gz
RUN gzip -dc /tmp/whisper-cli.gz > /usr/local/bin/whisper-cli && chmod 755 /usr/local/bin/whisper-cli && rm /tmp/whisper-cli.gz
COPY speech/LICENSE /opt/whisper-cpp-LICENSE
USER node
CMD ["node", "offline-speech.mjs"]

FROM base AS app
EXPOSE 3000
CMD ["node", "server.mjs"]
