FROM node:20-alpine

ENV NODE_ENV=production \
    PORT=5000

WORKDIR /app

# The backend has no runtime dependencies, so only package.json and source are needed.
COPY package.json ./
COPY src ./src

# Run as the unprivileged "node" user that ships with the image
USER node

EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1

CMD ["node", "src/server.js"]
