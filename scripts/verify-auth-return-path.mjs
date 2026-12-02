import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAuthReturnPath, withAuthReturnPath } from '../packages/web-auth/src/auth-return-path.ts';

test('recovery round trip preserves the exact project and item destination', () => {
  const target = '/work?program=tasks&projectId=900137&targetItemCode=QA-01';
  const reset = withAuthReturnPath('/password-reset?mode=code#form', target);
  const resetUrl = new URL(reset, 'https://local.test');
  assert.equal(resetUrl.searchParams.get('mode'), 'code');
  assert.equal(resetUrl.hash, '#form');
  const login = new URL(withAuthReturnPath('/login', resetUrl.searchParams.get('returnTo')), 'https://local.test');
  assert.equal(resolveAuthReturnPath(login.searchParams.get('returnTo'), '/home'), target);
});

test('unsafe destinations do not become login redirects or recovery context', () => {
  for (const value of ['https://outside.test', '//outside.test', '/\\outside.test', '/\noutside.test', 'javascript:alert(1)', null]) {
    assert.equal(resolveAuthReturnPath(value, '/home'), '/home');
    assert.equal(withAuthReturnPath('/password-reset', value), '/password-reset');
  }
});

test('external recovery providers and absent recovery links retain their configured contract', () => {
  for (const href of ['https://identity.test/reset', undefined]) {
    assert.equal(withAuthReturnPath(href, '/work?projectId=7'), href);
  }
});

test('business search queries retain spaces and non-ASCII characters through recovery', () => {
  const target = '/ssoo/search?q=프로젝트 검수&sourceApp=pms';
  const url = new URL(withAuthReturnPath('/password-reset', target), 'https://local.test');
  assert.equal(resolveAuthReturnPath(url.searchParams.get('returnTo'), '/home'), target);
});
