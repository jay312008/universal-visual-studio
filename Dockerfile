FROM node:22-slim AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10 --activate
COPY . .
RUN pnpm install --frozen-lockfile || pnpm install
RUN pnpm build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4200
ENV STUDIO_CLOUD_DATA_DIR=/data
ENV STUDIO_WEB_DIST=/app/apps/studio-web/dist
COPY --from=builder /app ./
VOLUME ["/data"]
EXPOSE 4200
CMD ["node", "apps/cloud-api/dist/server.js"]
