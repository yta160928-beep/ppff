import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 允许局域网同事通过本机 IP 访问开发服务器（Next.js 默认拦截跨源的 dev 请求）
  allowedDevOrigins: ["192.168.3.21"],
  // 将 playwright 排除出服务端打包，改用原生 Node require 加载其二进制依赖。
  // （Next.js 默认已自动外置 playwright，此处显式声明以防未来默认列表变动。）
  serverExternalPackages: ["playwright"],
};

export default nextConfig;
