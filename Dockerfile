FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS production

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY src/server ./src/server
COPY config ./config

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

# Create data directory for SQLite
RUN mkdir -p /app/data

CMD ["node", "src/server/index.js"]
