# syntax=docker/dockerfile:1.7
# Version épinglée, alignée sur .node-version (correctifs de sécurité Node.js)
ARG NODE_VERSION=24.22.1-alpine

# Manifests stage: seeds the install layer with version-blanked manifests, so a
# release bump does not invalidate it. See scripts/docker-prepare-manifests.js.
FROM node:$NODE_VERSION AS manifests

WORKDIR /manifests

COPY pnpm-lock.yaml .npmrc pnpm-workspace.yaml package.json ./
# The `pnpm-workspace.yaml` globs, copied wholesale then pruned to manifests:
# a new workspace member arrives on its own instead of silently missing here.
COPY packages/ ./packages/

COPY scripts/docker-prepare-manifests.js ./
# Anchored on both sides so nothing below depth 2 and nothing loose at depth 1
# reaches the output; what remains sits where a workspace glob selects, and the
# script refuses any manifest the lockfile does not declare. Modes are set
# explicitly rather than with `u=rwX`, whose X keeps an already-executable file
# executable — mode is part of the cache key downstream.
RUN find ./packages -mindepth 2 -maxdepth 2 ! -name package.json -exec rm -rf {} + \
  && find ./packages -mindepth 1 -maxdepth 1 ! -type d -exec rm -rf {} + \
  && find ./packages -mindepth 1 -maxdepth 1 -type d -empty -delete \
  && find . -type d -exec chmod 0755 {} + && find . -type f -exec chmod 0644 {} + \
  && node docker-prepare-manifests.js && rm docker-prepare-manifests.js


# Builder stage: install dependencies and build
FROM node:$NODE_VERSION AS builder

WORKDIR /app

# Enable pnpm via corepack
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

ARG NODE_USE_ENV_PROXY
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate

# Workspace config + lockfile + version-normalized package.jsons for install
COPY --from=manifests /manifests/ ./

ENV HUSKY=0

# Install dependencies with pnpm store cache
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --store-dir=/pnpm/store

# Build @socialgouv/cdtn-utils
COPY packages/code-du-travail-utils ./packages/code-du-travail-utils/
RUN pnpm --filter @socialgouv/cdtn-utils run build

# Build @socialgouv/modeles-social
COPY packages/code-du-travail-modeles ./packages/code-du-travail-modeles/
RUN pnpm --filter @socialgouv/modeles-social run build

# App build args
# L'image est partagée entre les environnements : seules les valeurs propres à
# l'image (commit, dont dérive la release Sentry) sont fixées au build. La configuration par
# environnement (URL du site, Matomo, buckets, Sentry DSN...) est lue à
# l'exécution, cf. packages/code-du-travail-frontend/src/runtime-env.ts
ENV GENERATE_SOURCEMAP=true
ENV NODE_ENV=production
ENV NEXT_PUBLIC_APP_ENV=production

ARG NEXT_PUBLIC_COMMIT
ENV NEXT_PUBLIC_COMMIT=$NEXT_PUBLIC_COMMIT

# Copy frontend source and build with Next.js cache persisted across builds
COPY packages/code-du-travail-frontend ./packages/code-du-travail-frontend/

RUN --mount=type=cache,id=next-cache,target=/tmp/.next-cache \
  --mount=type=secret,id=SENTRY_AUTH_TOKEN \
  sh -ce ' \
  cp -a /tmp/.next-cache packages/code-du-travail-frontend/.next/cache 2>/dev/null || true && \
  if [ -f /run/secrets/SENTRY_AUTH_TOKEN ]; then export SENTRY_AUTH_TOKEN="$(cat /run/secrets/SENTRY_AUTH_TOKEN)"; fi; \
  pnpm --filter @cdt/frontend run build && \
  rm -rf /tmp/.next-cache/* && \
  cp -a packages/code-du-travail-frontend/.next/cache/. /tmp/.next-cache/ 2>/dev/null || true \
  '

# Deploy (creates a production-ready deployment without dev dependencies)
# Clean build-time caches (webpack/swc) from .next to keep the runner image lean
# Ensure .next/cache/images exists for Next.js image optimization at runtime
RUN pnpm --filter @cdt/frontend deploy --prod --legacy /app/deploy && \
  cp -r /app/packages/code-du-travail-frontend/.next /app/deploy/.next && \
  rm -rf /app/deploy/.next/cache/webpack /app/deploy/.next/cache/swc && \
  mkdir -p /app/deploy/.next/cache/images && \
  cp -r /app/packages/code-du-travail-frontend/public/* /app/deploy/public/


# Runner stage: minimal Node runtime
FROM node:$NODE_VERSION AS runner

RUN apk --update --no-cache add ca-certificates && apk upgrade

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

# Copy deployed standalone files (with real node_modules, not symlinks)
COPY --from=builder --chown=1000:1000 /app/deploy /app

USER 1000

CMD ["node", "node_modules/next/dist/bin/next", "start"]
