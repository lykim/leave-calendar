# Konteks build: ../backend. Dua perintah cargo terpisah: feature `test-fixture` milik launcher uji
# tidak boleh ikut ke biner produksi (07-D).
FROM rust:1.100.1-bookworm@sha256:ee8a3230f0354f37138a93947f3e75893448215e160623e125340aa2da114b1d AS build
WORKDIR /src
COPY . .
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/src/target \
    mkdir /out \
    && cargo build --release --locked -p launcher-api && cp target/release/launcher-api /out/ \
    && cargo build --release --locked -p launcher-api-test && cp target/release/launcher-api-test /out/

FROM debian:bookworm-slim@sha256:8fc23199a66929a35c183c2592c022cd5a99f07fd512fc0e1b9cee4b7329fe2c AS api-prod
COPY --from=build /out/launcher-api /usr/local/bin/
CMD ["launcher-api"]

FROM debian:bookworm-slim@sha256:8fc23199a66929a35c183c2592c022cd5a99f07fd512fc0e1b9cee4b7329fe2c AS api
COPY --from=build /out/launcher-api-test /usr/local/bin/
CMD ["launcher-api-test", "serve"]
