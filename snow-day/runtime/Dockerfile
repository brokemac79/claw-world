FROM node:24.24.0-bookworm@sha256:4263982f73a031278ff65ad6b3ddcc9d1c636d841d09cc827b291030995dec3b AS build
WORKDIR /opt/agent
COPY package*.json ./
COPY no-installer/package.json no-installer/
RUN npm ci --ignore-scripts --no-audit --no-fund --fetch-retries 1
RUN --network=none npm rebuild --offline openclaw

# Keep the installer, its bundled dependencies and the build cache out of the guest.
FROM debian:bookworm-slim@sha256:89752e4ca018819124905ecbc6990f385c0e2aab3b7cf7ccb104d7ad3fc5ab5b
COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY --from=build /opt/agent /opt/agent
RUN --network=none useradd --uid 1001 -U sandbox \
    && test ! -e /opt/agent/node_modules/.bin/npm \
    && test -z "$(command -v npm)" \
    && node /opt/agent/node_modules/openclaw/openclaw.mjs --version
