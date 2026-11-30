# VeezBot - veezbot.com
# The viewer site: its pages and the committed GLBs (public/models/, written by `pnpm build`), served by Node.
# Nothing is evaluated here: the CAD kernel stays a build-time tool. Context: this repo.

FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

FROM base AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm build:site

FROM base AS runner
WORKDIR /app
# BUILD_VERSION: the build arg the deploy always passes; APP_VERSION: what /health reports.
ARG BUILD_VERSION=dev
LABEL org.opencontainers.image.version=$BUILD_VERSION
ENV NODE_ENV=production PORT=3002 APP_VERSION=$BUILD_VERSION
COPY --from=builder /app/.output ./
EXPOSE 3002
CMD ["node", "server/index.mjs"]
