FROM caddy:2-alpine
COPY app/dist/ /usr/share/caddy/
COPY deploy/Caddyfile /etc/caddy/Caddyfile
