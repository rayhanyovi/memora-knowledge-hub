# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS deps
WORKDIR /workspace

COPY memora-knowledge-hub/package.json memora-knowledge-hub/package-lock.json ./memora-knowledge-hub/
COPY blocksmith/packages/editor/package.json ./blocksmith/packages/editor/
COPY blocksmith/packages/editor/dist ./blocksmith/packages/editor/dist/

WORKDIR /workspace/memora-knowledge-hub
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /workspace

COPY --from=deps /workspace /workspace
COPY memora-knowledge-hub ./memora-knowledge-hub
COPY blocksmith/packages/editor ./blocksmith/packages/editor

WORKDIR /workspace/memora-knowledge-hub
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /workspace/memora-knowledge-hub/public ./public
COPY --from=builder /workspace/memora-knowledge-hub/.next/standalone ./
COPY --from=builder /workspace/memora-knowledge-hub/.next/static ./.next/static

EXPOSE 3000

CMD ["node", "server.js"]
