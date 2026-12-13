FROM node:26-slim

LABEL org.opencontainers.image.source=https://github.com/ruchira088/react-template

WORKDIR /opt/front-end

COPY package.json .
COPY package-lock.json .

ARG TARGETARCH

# Node >= 26.14 crashes with "Illegal instruction" when the arm64 build runs
# under QEMU on CI runners: QEMU mishandles pointer authentication for the
# PIE-linked node binary. Turning pauth off in the emulated CPU avoids it.
# The variable is harmless on real arm64 hardware and never set for amd64.
RUN if [ "$TARGETARCH" = "arm64" ]; then export QEMU_CPU=max,pauth=off; fi && npm ci

COPY . .

EXPOSE 5173

CMD ["npm", "run", "start:dev"]
