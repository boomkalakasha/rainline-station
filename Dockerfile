FROM node@sha256:5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d AS runtime-base
FROM runtime-base AS dependencies
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

FROM runtime-base
WORKDIR /game
COPY --chown=node:node --from=dependencies /game/node_modules ./node_modules
COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node index.html sw.js ./
COPY --chown=node:node server/ ./server/
COPY --chown=node:node src/engine.js src/levels.js ./src/
COPY --chown=node:node LICENSE ./
USER node
ENV HOST=0.0.0.0 PORT=18742
EXPOSE 18742
CMD ["node", "server/start.cjs"]
