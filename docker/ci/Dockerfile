FROM node:24-alpine

ARG PNPM_VERSION=12.18.0
ARG NPM_REGISTRY=https://registry.npmmirror.com

RUN sed -i 's#dl-cdn.alpinelinux.org#mirrors.ustc.edu.cn#' /etc/apk/repositories \
    && apk add --no-cache git

RUN npm install -g pnpm@${PNPM_VERSION} --registry=${NPM_REGISTRY} \
    && node -v && git --version && pnpm --version

ENV npm_config_registry=${NPM_REGISTRY} \
    COREPACK_NPM_REGISTRY=${NPM_REGISTRY}
WORKDIR /drone/src
