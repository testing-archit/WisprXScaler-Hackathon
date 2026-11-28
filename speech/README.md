# Local speech executable

The compressed Linux amd64 and arm64 binaries are built from whisper.cpp release v1.8.2 using the Dockerfile in this directory. The runtime image unpacks the executable for its platform. Build tools stay out of the judge's startup path.

To reproduce the executables, run the following from the repository root with Docker Buildx.

```sh
docker buildx build -f speech/Dockerfile --platform linux/amd64,linux/arm64 --output type=local,dest=/tmp/saathi-whisper .
for arch in amd64 arm64; do
  gzip -n -9 -c "/tmp/saathi-whisper/linux_${arch}/whisper-cli" > "speech/linux-${arch}/whisper-cli.gz"
done
```

The model downloader in `app/whisper-model.mjs` pins the multilingual Small Q5_1 weights by repository revision and SHA-256. The original whisper.cpp software license is included in this directory, and the model license is in `app/Whisper-LICENSE.txt`.
