# Wiremit transfers: the web app and its API, as one small Node image.
#
#   docker build -t wiremit-transfers .
#   docker run -p 3000:3000 -e DATABASE_URL=postgresql://user:password@host:5432/dbname wiremit-transfers
#
# Normally you start it with docker compose, which also starts the database (see docker-compose.yml).

# ---- Build -----------------------------------------------------------------
FROM node:22-slim AS build
WORKDIR /app

# Install dependencies first, so this layer is cached until package files change.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Build a standalone Node server (Vercel builds use a different adapter; see vite.config.js).
ENV ADAPTER=node
RUN npm run build
# Keep only what the running server needs.
RUN npm prune --omit=dev

# ---- Run -------------------------------------------------------------------
FROM node:22-slim
WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build

# Do not run as root.
USER node
EXPOSE 3000

# Healthy once /health answers 200, which also proves the database can be reached.
HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Database settings come from environment variables (DATABASE_URL), never from the image.
CMD ["node", "build"]
