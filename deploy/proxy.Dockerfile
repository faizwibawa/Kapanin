# Build the React frontend with Node, then ship only static files in NGINX.
# The deployment VM needs no Node installed: everything is built inside Docker.

FROM node:22-alpine AS build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV KAPANIN_BASE_PATH=/app/
RUN npm run build

FROM nginx:1.28-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /build/dist /usr/share/nginx/html/app
