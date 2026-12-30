FROM node:24-bookworm-slim
WORKDIR /srv/cinema
COPY assets/ assets/
COPY *.js *.cjs *.css index.html community.html cinema.webmanifest ./
RUN mkdir -p /data && chown node:node /data
ENV DATABASE=/data/audience.sqlite HOST=0.0.0.0 PORT=8787
EXPOSE 8787
USER node
CMD ["node","service.cjs","serve"]
