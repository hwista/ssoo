const ssooCspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.gravatar.com",
  "font-src 'self' data:",
  "connect-src 'self' http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:* https:",
  "frame-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'trusted-types ssoo-dms-markdown default nextjs nextjs#bundler dompurify',
].join('; ');

const releaseSha = process.env.SSOO_RELEASE_SHA?.trim();
const releaseHeaders = /^[0-9a-f]{40}$/u.test(releaseSha ?? '')
  ? [{ key: 'X-SSOO-Release-SHA', value: releaseSha }]
  : [];

const ssooEnforcedCsp = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";

const ssooCommonHeaders = [
  {
    key: 'Content-Security-Policy-Report-Only',
    value: ssooCspReportOnly,
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
  ...releaseHeaders,
];

function escapePathPattern(value) {
  return value.replace(/^\/+/u, '').replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

/**
 * 공용 보안 헤더를 만든다.
 * upstreamCspPaths: 서버가 응답마다 정한 Content-Security-Policy를 그대로 전달해야 하는 경로(정확히 일치).
 * Next.js 설정 헤더는 route 응답의 같은 키를 덮어쓰므로 이 경로에서만 공용 CSP를 빼고 나머지 헤더는 유지한다.
 */
function createSsooSecurityHeaders({ upstreamCspPaths = [] } = {}) {
  const excluded = upstreamCspPaths.map(escapePathPattern);
  const cspSource = excluded.length > 0
    ? `/:path((?!(?:${excluded.join('|')})$).*)`
    : '/:path*';
  return [
    { source: '/:path*', headers: ssooCommonHeaders },
    { source: cspSource, headers: [{ key: 'Content-Security-Policy', value: ssooEnforcedCsp }] },
  ];
}

module.exports = { createSsooSecurityHeaders };
