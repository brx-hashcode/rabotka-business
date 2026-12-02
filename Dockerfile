FROM node:22-alpine AS base
# pnpm 11, the version that writes pnpm-lock.yaml. pnpm 9 reads `overrides`
# only from package.json, so it sees none, while the lockfile records the ones
# in pnpm-workspace.yaml: `--frozen-lockfile` then fails with
# ERR_PNPM_LOCKFILE_CONFIG_MISMATCH. pnpm 11 also honours `allowBuilds`.
RUN npm install -g pnpm@11

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY . .
COPY --from=deps /app/node_modules ./node_modules
ENV NEXT_TELEMETRY_DISABLED=1
# The commit, shown in the sidebar (next.config.ts): the build has no .git.
ARG APP_VERSION
ENV APP_VERSION=$APP_VERSION
# "1" offers English beside French (src/i18n/config.ts). Read when the app is
# built, so it is a build argument: empty unless the workflow passes it.
ARG NEXT_PUBLIC_OFFER_ENGLISH
ENV NEXT_PUBLIC_OFFER_ENGLISH=$NEXT_PUBLIC_OFFER_ENGLISH
RUN pnpm run build

# `output: "standalone"` (next.config.ts) emits a self-contained server.js with
# only the traced node_modules. It does not copy public/ or .next/static, so
# both are added next to it here and server.js serves them.
FROM node:22-alpine AS production
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3500

RUN addgroup -S nodejs -g 1001 && adduser -S nextjs -u 1001 -G nodejs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs

# BACKEND_URL is read at runtime by src/proxy.ts and comes from .env, so one
# image serves every environment.
EXPOSE 3500
CMD ["node", "server.js"]
