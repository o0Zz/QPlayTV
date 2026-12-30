# QPlayTV for a PC browser: the folder app/ served by nginx, nothing else. No build step, no proxy:
# the browser calls the IPTV server itself (conditions in README.md, "Use it in a PC browser").
#   docker build -t qplaytv .
#   docker run -d -p 8080:80 qplaytv
FROM nginx:alpine
LABEL org.opencontainers.image.source="https://github.com/o0Zz/QPlayTV"
LABEL org.opencontainers.image.description="QPlayTV, free IPTV player, served for a PC browser"
LABEL org.opencontainers.image.licenses="MIT"
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY app/ /usr/share/nginx/html/
# js/build.js (version shown in the interface) is written by tools/stamp.js and is not kept in git:
# a build from bare sources gets a neutral one
RUN [ -f /usr/share/nginx/html/js/build.js ] || printf "var QP = window.QP || {};\nQP.version = '0.0.0';\nQP.revision = '';\n" > /usr/share/nginx/html/js/build.js
EXPOSE 80
