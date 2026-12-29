const path = require('path');
const { createSsooSecurityHeaders } = require('./next-security-headers.cjs');

const BASE_TRANSPILE_PACKAGES = [
  '@ssoo/types',
  '@ssoo/web-auth',
  '@ssoo/web-shell',
  '@ssoo/web-ui',
];
const GLOBAL_IMAGE_REMOTE_PATTERNS = [
  {
    protocol: 'https',
    hostname: 'www.gravatar.com',
  },
];

function uniq(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function mergeImageRemotePatterns(imageOptions) {
  return [
    ...GLOBAL_IMAGE_REMOTE_PATTERNS,
    ...(imageOptions?.remotePatterns ?? []),
  ];
}

function createSsooNextConfig(options = {}) {
  const {
    appDir,
    transpilePackages = [],
    serverExternalPackages = [],
    images,
    headers,
    upstreamCspPaths = [],
    ...overrides
  } = options;

  const mergedImages = {
    ...(images ?? {}),
    remotePatterns: mergeImageRemotePatterns(images),
  };

  return {
    reactStrictMode: true,
    output: 'standalone',
    outputFileTracingRoot: appDir ? path.join(appDir, '../../..') : undefined,
    transpilePackages: uniq([...BASE_TRANSPILE_PACKAGES, ...transpilePackages]),
    // lint 게이트는 ESLint CLI(`pnpm lint`, 커밋 전 검사·verify:core)다. Next 빌드 내장 lint는
    // 앱별 기준선(eslint-suppressions.json)을 읽지 못해 기준선으로 묶은 기존 위반으로 빌드를 막으므로 끈다.
    eslint: { ignoreDuringBuilds: true },
    ...overrides,
    ...(serverExternalPackages.length > 0
      ? { serverExternalPackages: uniq(serverExternalPackages) }
      : {}),
    images: mergedImages,
    async rewrites() {
      return [
        {
          source: '/favicon.ico',
          destination: '/ssot-icon.svg',
        },
      ];
    },
    async headers() {
      const appHeaders = typeof headers === 'function' ? await headers() : [];
      return [...createSsooSecurityHeaders({ upstreamCspPaths }), ...appHeaders];
    },
  };
}

module.exports = {
  BASE_TRANSPILE_PACKAGES,
  GLOBAL_IMAGE_REMOTE_PATTERNS,
  createSsooNextConfig,
};
