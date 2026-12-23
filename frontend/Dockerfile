FROM node AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html ./
COPY tsconfig.json ./
COPY tsconfig.node.json ./
COPY tsconfig.app.json ./
COPY vite.config.ts ./
COPY eslint.config.js ./
COPY src ./src
RUN npm run build

FROM nginx
COPY --from=build /app/dist /usr/share/nginx/html