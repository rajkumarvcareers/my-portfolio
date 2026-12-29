FROM node:24-bookworm-slim AS assets
WORKDIR /build
COPY package*.json ./
RUN npm ci
COPY frontend frontend
COPY shared shared
COPY scripts/build.js scripts/build.js
COPY knowledge_base/portfolio.json knowledge_base/portfolio.json
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
COPY knowledge_base knowledge_base
COPY --from=assets /build/dist dist
USER 10001
EXPOSE 8787
CMD ["python","-m","uvicorn","backend.main:app","--host","0.0.0.0","--port","8787"]
