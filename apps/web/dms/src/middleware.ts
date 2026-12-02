import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  resolveSsooRoutePolicyDecision,
} from '@ssoo/web-shell/route-policy';
import { parseDmsDocumentEntryPath } from '@/lib/utils/documentEntry';
import { ALLOWED_PATH_PREFIXES, APP_HOME_PATH, ROOT_ENTRY_PATHS } from '@/lib/constants/routes';

/**
 * DMS 루트 고정 라우팅 정책
 *
 * DMS의 일반 진입은 `/` 셸이며 공개 인증/검색, 설정과 문서 deep link를
 * 기존 AppLayout의 탭/권한 처리로 연결한다.
 *
 * 검색/알림의 유효한 `/doc/...` 주소는 경로를 보존한 채 기존 문서 탭으로 전달한다.
 * `/doc/new` 같은 미등록 진입은 기존 루트 복구를 유지한다.
 * `/settings/{surface}/{sectionId}`는 운영자가 새로고침·북마크·Admin 연결을 사용할 수
 * 있도록 기존 AppLayout/settings 권한 계약으로 handoff하는 공식 deep link다.
 */
export function middleware(request: NextRequest) {
  if (parseDmsDocumentEntryPath(request.nextUrl.pathname)) {
    const destination = request.nextUrl.clone();
    destination.pathname = APP_HOME_PATH;
    return NextResponse.rewrite(destination);
  }
  const decision = resolveSsooRoutePolicyDecision(request.nextUrl.pathname, {
    allowedPaths: ROOT_ENTRY_PATHS,
    allowedPrefixes: ALLOWED_PATH_PREFIXES,
    fallbackPath: '/not-found',
    mode: 'rewrite',
    legacyPaths: ['/home', '/access-requests', '/my-access-requests'],
    legacyPrefixes: ['/doc', '/ai'],
    legacyRedirectPath: APP_HOME_PATH,
    sharedUserSurfaceRewritePath: APP_HOME_PATH,
  });

  if (decision.action === 'next') {
    return NextResponse.next();
  }

  // 알려진 virtual path만 기존 루트 복귀를 유지하고, 미등록 주소는 404로 안내한다.
  if (decision.action === 'rewrite') {
    return NextResponse.rewrite(new URL(decision.path, request.url));
  }

  return NextResponse.redirect(new URL(decision.path, request.url));
}

export const config = {
  // API, Next 내부 경로, 정적 파일은 주소 고정 정책 대상에서 제외한다.
  matcher: ['/doc/:path*', '/((?!api|_next|.*\\..*|favicon.ico).*)'],
};
