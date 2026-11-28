FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libgomp1 espeak-ng && rm -rf /var/lib/apt/lists/* && mkdir -p /app/data && chown node:node /app/data
ARG TARGETARCH
COPY speech/linux-${TARGETARCH}/whisper-cli.gz /tmp/whisper-cli.gz
RUN gzip -dc /tmp/whisper-cli.gz > /usr/local/bin/whisper-cli && chmod 755 /usr/local/bin/whisper-cli && rm /tmp/whisper-cli.gz
COPY speech/LICENSE /opt/whisper-cpp-LICENSE
ENV TZ=Asia/Kolkata
WORKDIR /app
COPY app/ ./
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
