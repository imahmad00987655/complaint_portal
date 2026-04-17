# Stage 1: Dependencies
FROM node:18-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files
COPY package.json package-lock.json* ./

# Install all dependencies including devDependencies (needed for TypeScript types during build)
# npm ci by default installs devDependencies unless --only=production is used
RUN npm ci

# Verify @types/mssql is installed (helps debug if types are missing)
RUN ls -la node_modules/@types/mssql || echo "WARNING: @types/mssql not found"

# Stage 2: Builder
FROM node:18-alpine AS builder
WORKDIR /app

# Copy node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY . .

# Create public folder if it doesn't exist (needed for Next.js build)
RUN mkdir -p ./public

# Set environment variables for build
ENV NEXT_TELEMETRY_DISABLED 1

# Build the application
RUN npm run build

# Stage 3: Runner
FROM node:18-alpine AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy necessary files
# Copy standalone output (includes server.js and minimal dependencies)
COPY --from=builder /app/.next/standalone ./
# Copy static files for Next.js
COPY --from=builder /app/.next/static ./.next/static
# Copy public folder (created in builder stage, even if empty)
COPY --from=builder /app/public ./public

# Set correct permissions
RUN chown -R nextjs:nodejs /app

USER nextjs

EXPOSE 6127

ENV PORT 6127
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]

