# Estágio 1: dependências e build
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Estágio 2: imagem final, só com o necessário para rodar
FROM node:20-alpine AS run
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/migracoes ./migracoes
COPY --from=build /app/scripts ./scripts
USER node
EXPOSE 3000
# Aplica as migrações pendentes e sobe o servidor
CMD ["sh", "-c", "node scripts/migrar.mjs && node server.js"]
