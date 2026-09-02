# miadi-redis — the Miadi platform's own Redis instance.
#
# Pinned to the 8.x line to match the reported redis_version of the Upstash
# database this data was migrated from (8.2.0). DUMP payloads carry an RDB
# version in their footer and RESTORE rejects a payload newer than the
# receiving server, so migrating into a 7.x image would have failed.

FROM redis:8-alpine

LABEL org.opencontainers.image.title="miadi-redis" \
      org.opencontainers.image.description="Self-hosted Redis for the Miadi platform" \
      org.opencontainers.image.source="https://github.com/jgwill/Miadi"

COPY redis.conf /etc/miadi-redis/redis.conf
COPY entrypoint.sh /usr/local/bin/miadi-redis-entrypoint.sh

RUN chmod 0755 /usr/local/bin/miadi-redis-entrypoint.sh \
    && chmod 0644 /etc/miadi-redis/redis.conf \
    && chown -R redis:redis /etc/miadi-redis

USER redis
EXPOSE 6335

ENTRYPOINT ["/usr/local/bin/miadi-redis-entrypoint.sh"]
