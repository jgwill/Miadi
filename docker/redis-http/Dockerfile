# miadi-redis-http — Upstash REST dialect over miadi-redis.
#
# Deliberately ours rather than a third-party image: this process sits in the
# path of every Redis call the app makes, and the base64 response contract it
# has to honour is subtle enough that it needs to be readable and logged.

FROM node:22-alpine

LABEL org.opencontainers.image.title="miadi-redis-http" \
      org.opencontainers.image.description="Upstash-REST-compatible HTTP gateway for miadi-redis" \
      org.opencontainers.image.source="https://github.com/jgwill/Miadi"

WORKDIR /app

# --chmod is explicit: this repo's files are mode 0660 on the build host and
# COPY preserves that, which leaves them unreadable to the non-root runtime user.
COPY --chmod=0644 package.json ./
RUN npm install --omit=dev --no-audit --no-fund \
    && npm cache clean --force

COPY --chmod=0644 server.js ./

USER node
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "require('node:http').get('http://127.0.0.1:8080/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]
