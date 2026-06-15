# ── 竞品分析工具 · Zeabur 容器部署 ───────────────────────────────────────────
# 用 Microsoft 官方 Playwright 镜像作基础：已内置 Node.js + Chromium 浏览器二进制
# + 全部系统依赖（libnss3/libatk 等），无头浏览器抓取开箱即用，无需再 install。
# 镜像版本号必须与 package.json 里的 playwright 版本一致（当前 1.60.0）。
FROM mcr.microsoft.com/playwright:v1.60.0-noble

WORKDIR /app

# 先单独拷贝依赖清单，利用 Docker 层缓存：依赖没变就不重装
COPY package.json package-lock.json ./
RUN npm ci

# 拷贝源码并构建。.dockerignore 已排除 .env.local，密钥不会进镜像
COPY . .
RUN npm run build

ENV NODE_ENV=production
# Zeabur 通过 PORT 环境变量注入端口，next start 会自动读取并监听 0.0.0.0
EXPOSE 3000
CMD ["npm", "run", "start"]
