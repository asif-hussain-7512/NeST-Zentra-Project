FROM nginx:1.27-alpine

# These are substituted into the Nginx template at container start (envsubst).
ENV BACKEND_HOST=backend \
    BACKEND_PORT=5000

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/

EXPOSE 80
