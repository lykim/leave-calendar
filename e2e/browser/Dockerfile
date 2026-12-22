# Browser smoke S0-07: Chromium resmi Playwright, ditambah certutil (impor CA) dan curl (kasus dua cookie).
# Versi playwright harus sama dengan e2e/package.json.
FROM mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199
RUN apt-get update \
    && apt-get install -y --no-install-recommends libnss3-tools curl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g playwright@1.66.1
