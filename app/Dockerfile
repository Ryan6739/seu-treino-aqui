# Node 24 (LTS). O Node 20 perdeu o suporte de segurança em abril de 2026.

# Estágio 1: dependências completas e build
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Estágio 2: só as dependências de produção (sem Playwright, Vitest, TypeScript...)
FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Estágio 3: imagem final, só com o necessário para rodar
FROM node:24-alpine AS run
ENV NODE_ENV=production
# O servidor standalone escuta em HOSTNAME; o Docker define HOSTNAME como o ID do container
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/migracoes ./migracoes
COPY --from=build /app/scripts ./scripts
USER node
EXPOSE 3000
# O Coolify e o Docker usam esta checagem para saber se o site e o banco estão de pé
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/saude').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Aplica as migrações pendentes e sobe o servidor
CMD ["sh", "-c", "node scripts/migrar.mjs && node server.js"]
