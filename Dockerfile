FROM node:22-slim

WORKDIR /app

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
ENV API_HOST=0.0.0.0
ENV PORT=8080

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/engine/package.json packages/engine/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN npm ci --include=dev

COPY packages/ packages/
COPY apps/api/ apps/api/
COPY database/ database/
COPY data/visual_embeddings.f16.bin data/visual_embeddings_ids.json data/

RUN npm run build -w @animatch/engine

EXPOSE 8080

CMD ["npm", "run", "start", "-w", "@animatch/api"]
