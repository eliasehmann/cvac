# Builds cvac with its dev tools, then runs it without them.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium && rm -rf /var/lib/apt/lists/*
ENV CVAC_CHROMIUM=/usr/bin/chromium
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist dist
COPY blocks blocks
COPY example example
COPY samples samples
COPY schema schema
COPY styles styles
COPY themes themes
# Runs as the image's unprivileged user. It can still read and write the mounted CV folder when that belongs to user 1000, the usual first user.
USER node
EXPOSE 4321
ENTRYPOINT ["node", "/app/dist/cli.js"]
CMD ["dev", "/cv", "--host"]
