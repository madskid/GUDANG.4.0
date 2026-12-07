# Stage 1: Build frontend and generate Prisma client
FROM node:22-alpine AS builder
WORKDIR /app

# Install build dependencies for better-sqlite3 (native module)
RUN apk add --no-cache python3 make g++

# Install dependencies
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Generate Prisma client
RUN npx prisma generate

# Copy source and build frontend
COPY . .
RUN npm run build

# Stage 2: Production image
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Install runtime dependencies for better-sqlite3
RUN apk add --no-cache libstdc++

# Install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy built assets and generated Prisma
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma7.config.ts ./prisma7.config.ts
COPY --from=builder /app/server ./server
COPY --from=builder /app/src/utils ./src/utils
COPY --from=builder /app/node_modules/better-sqlite3 ./node_modules/better-sqlite3

# Ensure the SQLite database directory exists
RUN mkdir -p database

# Expose port
EXPOSE 3008

# Start server
CMD ["sh", "-c", "npx prisma db push && node --import tsx server/index.ts"]