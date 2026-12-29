function isSafeRelativePath(value: string | null | undefined): value is string {
  return Boolean(value && value.startsWith('/') && !value.startsWith('//')
    // eslint-disable-next-line no-control-regex -- 리다이렉트 경로의 제어문자를 거부하는 보안 검사
    && !value.includes('\\') && !/[\u0000-\u001f\u007f]/.test(value) && !value.includes('://'));
}

export function resolveAuthReturnPath(returnTo: string | null | undefined, fallbackPath: string): string {
  return isSafeRelativePath(returnTo) ? returnTo : fallbackPath;
}

/** Carry local workflow context through login/recovery without changing external providers. */
export function withAuthReturnPath(href: string | undefined, returnTo: string | null | undefined): string | undefined {
  if (!isSafeRelativePath(href) || !isSafeRelativePath(returnTo)) return href;
  const url = new URL(href, 'https://ssoo.invalid');
  url.searchParams.set('returnTo', returnTo);
  return `${url.pathname}${url.search}${url.hash}`;
}
