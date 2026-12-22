FROM oven/bun:1.5-alpine AS packages
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# Distroless: Bun and the C library, nothing else. No shell or package manager means next to nothing to patch.
FROM oven/bun:1.5-distroless
WORKDIR /app
ENV NODE_ENV=production PORT=3000

COPY --from=packages /app/node_modules ./node_modules
# The server bundles src/ at startup (bunfig.toml loads the xp.css fix plugin) and serves public/ drop-ins.
COPY package.json bunfig.toml xp-css-fix.ts tsconfig.json ./
COPY src ./src
COPY public ./public

USER nonroot
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --start-interval=1s \
  CMD ["bun", "-e", "process.exit((await fetch(`http://127.0.0.1:${process.env.PORT}/`)).ok ? 0 : 1)"]
CMD ["src/index.ts"]
