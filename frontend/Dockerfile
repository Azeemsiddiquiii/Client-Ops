FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json .
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
ARG VERSION=1.0.0
LABEL org.opencontainers.image.version=$VERSION
USER root
RUN printf '%s\n' "$VERSION" > /usr/share/nginx/html/version.txt
USER 101
EXPOSE 8080
