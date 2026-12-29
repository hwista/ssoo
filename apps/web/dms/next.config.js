const { createSsooNextConfig } = require('../../../packages/web-shell/next-config.cjs');

/** @type {import('next').NextConfig} */
const nextConfig = createSsooNextConfig({
  appDir: __dirname,
  serverExternalPackages: ['@napi-rs/canvas', 'pdfjs-dist'],
  // 첨부 응답은 서버가 파일 종류별 CSP(sandbox, PDF 제외)를 정한다. 공용 CSP로 덮어쓰지 않는다.
  upstreamCspPaths: ['/api/file/serve-attachment'],
});

module.exports = nextConfig;
