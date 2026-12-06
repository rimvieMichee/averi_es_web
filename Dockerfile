# ========== Image de production de l'interface : build Angular puis nginx ==========
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx ng build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/averiweb/browser /usr/share/nginx/html
EXPOSE 80
