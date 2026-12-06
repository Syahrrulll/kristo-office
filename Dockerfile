# Stage 1: Build React + Three.js Frontend
FROM node:24-slim AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm install
COPY client/ ./
RUN npm run build

# Stage 2: Production Node 24 Runtime (includes built-in node:sqlite + Express + WebSocket + MCP)
FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=10000

COPY server/package*.json ./server/
RUN npm --prefix server install --omit=dev

COPY server/src ./server/src
COPY --from=client-builder /app/client/dist ./client/dist

RUN mkdir -p /app/server/data/avatars

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 10000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/index.js"]
