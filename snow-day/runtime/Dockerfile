FROM node:24.24.0-bookworm@sha256:4263982f73a031278ff65ad6b3ddcc9d1c636d841d09cc827b291030995dec3b
WORKDIR /opt/agent
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund --fetch-retries 1 && npm cache clean --force && useradd -U sandbox
RUN --network=none npm rebuild --offline openclaw && node node_modules/openclaw/openclaw.mjs --version
WORKDIR /
