# Multi-stage Dockerfile optimized for Render Free Tier (Node 22 Alpine)
FROM node:22-alpine AS builder
WORKDIR /app
ENV NODE_OPTIONS="--max-old-space-size=1536"
ENV NG_CLI_ANALYTICS="false"

# Copy package manifests & lockfiles first for Docker layer caching
COPY package.json ./
COPY backend/package*.json ./backend/
COPY mobile-app/package*.json ./mobile-app/
COPY driver-app/package*.json ./driver-app/
COPY admin-portal/package*.json ./admin-portal/

RUN npm --prefix backend ci --omit=dev --no-audit --no-fund
RUN npm --prefix mobile-app ci --no-audit --no-fund
RUN npm --prefix driver-app ci --no-audit --no-fund
RUN npm --prefix admin-portal ci --no-audit --no-fund

# Copy source & build all 3 SPAs + OTA zip bundles
COPY backend ./backend
COPY mobile-app ./mobile-app
COPY driver-app ./driver-app
COPY admin-portal ./admin-portal
COPY scripts ./scripts

RUN npm run build

# Slim Production Runtime Image (uses ~55 MB RAM on Render Free Tier)
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/backend ./backend
COPY --from=builder /app/mobile-app/www ./mobile-app/www
COPY --from=builder /app/driver-app/www ./driver-app/www
COPY --from=builder /app/admin-portal/dist/admin-portal ./admin-portal/dist/admin-portal

EXPOSE 10000

CMD ["node", "--no-warnings", "backend/src/index.js"]
