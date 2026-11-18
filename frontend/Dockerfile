# Image de l'interface Next.js (ticket CI-03).
# Trois étapes : dépendances, build, puis une image finale minimale (sortie « standalone »).
# Node 24 comme l'équipe (Next 15 et les outils de test demandent Node 22 ou plus).

FROM node:24-alpine AS dependances
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Adresse de l'API vue depuis le serveur Next. Les réécritures /api/* sont figées au build.
ARG API_URL_INTERNE=http://api:8000
ENV API_URL_INTERNE=${API_URL_INTERNE}
COPY --from=dependances /app/node_modules ./node_modules
COPY . .
RUN mkdir -p public && npm run build

FROM node:24-alpine AS final
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# Utilisateur non root (fourni par l'image node).
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
