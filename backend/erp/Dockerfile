FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY src ./src
COPY erp ./erp
COPY tsconfig.json ./
RUN npm run build && npm prune --omit=dev
USER node
CMD ["node","erp/server.mjs"]
