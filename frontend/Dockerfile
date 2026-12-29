FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG BACKEND_PROVIDER=firebase
ARG BACKEND_URL=http://backend:8000
ARG PUBLIC_URL=http://localhost:8080
ARG ADSENSE_CLIENT=
ENV BACKEND_PROVIDER=$BACKEND_PROVIDER BACKEND_URL=$BACKEND_URL PUBLIC_URL=$PUBLIC_URL ADSENSE_CLIENT=$ADSENSE_CLIENT NEXT_TELEMETRY_DISABLED=1
RUN npm run build
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node","server.js"]
