FROM node:22-bookworm AS builder

RUN npm install --global pnpm@10.30.3

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY prisma ./prisma
COPY src ./src
COPY types ./types
COPY tsconfig.json tsup.config.ts ./
RUN npm run prisma:generate && npm run build

FROM node:22-bookworm AS runner

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/dist ./dist
RUN mkdir -p /app/temp && chown node:node /app/temp

USER node
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && exec node dist/server.js"]
