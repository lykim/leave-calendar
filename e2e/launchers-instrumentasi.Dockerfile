# Build terinstrumentasi untuk mengumpulkan coverage dari smoke (gate S0-05, dipakai ci/instrumentasi/compose.yml). Bukan artefak produksi.
# Berkas ini ikut hashGate (ci/lib/bukti.mjs) walau di luar ci/: bake Compose hanya membaca dari e2e/ dan backend/.
# Konteks: ../backend. `%c` + relocation = profil ditulis selagi proses jalan; API tidak menangani SIGTERM,
# jadi tanpa ini profilnya kosong saat container dihentikan.
FROM rust:1.100.1-bookworm@sha256:ee8a3230f0354f37138a93947f3e75893448215e160623e125340aa2da114b1d AS build
WORKDIR /src
COPY . .
ENV RUSTFLAGS="-Cinstrument-coverage -Cllvm-args=-runtime-counter-relocation" CARGO_TARGET_DIR=/cov-target LLVM_PROFILE_FILE=/tmp/build-%p.profraw
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,id=calendar-cov,target=/cov-target \
    mkdir /out \
    && cargo build --release --locked -p launcher-api && cp /cov-target/release/launcher-api /out/ \
    && cargo build --release --locked -p launcher-api-test && cp /cov-target/release/launcher-api-test /out/

FROM debian:bookworm-slim@sha256:8fc23199a66929a35c183c2592c022cd5a99f07fd512fc0e1b9cee4b7329fe2c AS api-prod
ENV LLVM_PROFILE_FILE=/cov/%m-%p%c.profraw
COPY --from=build /out/launcher-api /usr/local/bin/
CMD ["launcher-api"]

FROM debian:bookworm-slim@sha256:8fc23199a66929a35c183c2592c022cd5a99f07fd512fc0e1b9cee4b7329fe2c AS api
ENV LLVM_PROFILE_FILE=/cov/%m-%p%c.profraw
COPY --from=build /out/launcher-api-test /usr/local/bin/
CMD ["launcher-api-test", "serve"]

# llvm-cov harus dari toolchain yang sama dengan pembangun biner.
FROM build AS alat
RUN rustup component add llvm-tools-preview
