# Stage 1: Build Vite + React + TypeScript app
FROM node:20-alpine AS builder
WORKDIR /app

ARG VITE_API_BASE=/api
ARG VITE_DEMO_MODE=false
ENV VITE_API_BASE=$VITE_API_BASE
ENV VITE_DEMO_MODE=$VITE_DEMO_MODE

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve static bundle via Nginx
FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
