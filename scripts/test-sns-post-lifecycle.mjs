import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import test from 'node:test';

const require = createRequire(new URL('../apps/web/sns/package.json', import.meta.url));
const ts = require('typescript');
const { QueryClient, InfiniteQueryObserver } = require('@tanstack/react-query');

function setup() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } });
  const requests = [];
  const events = [];
  let remove = async () => ({});
  let feed = async () => ({ data: { data: { items: [], nextCursor: null } } });
  let refetches = 0;
  const api = new Proxy({}, { get: (_target, name) => (...args) => { requests.push({ name, args }); return name === 'remove' ? remove(...args) : name === 'feed' ? feed(...args) : Promise.resolve({ data: {} }); } });
  const exports = {};
  const source = ts.transpileModule(readFileSync(new URL('../apps/web/sns/src/hooks/queries/usePosts.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(source, {
    exports,
    require: name => {
      if (name === '@ssoo/web-auth') return { dispatchSsooUserSurfaceChanged: detail => events.push(detail) };
      if (name === '@tanstack/react-query') return {
        useQueryClient: () => client,
        useMutation: options => options,
        useInfiniteQuery: options => options,
        useMutationState: options => client.getMutationCache().findAll(options.filters).map(options.select),
        useQuery: options => ({ data: client.getQueryData(options.queryKey) ?? options.initialData, refetch: async () => { refetches++; return {}; } }),
      };
      if (name.includes('auth.store')) return { useAuthStore: selector => selector({ user: { userId: '1' } }) };
      if (name.includes('/posts')) return { postsApi: api };
      throw new Error('Unexpected dependency: '+name);
    },
  });
  return { client, hooks: exports, requests, events, setRemove: handler => { remove = handler; }, setFeed: handler => { feed = handler; }, refetches: () => refetches };
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

test('pending deletion blocks the same user/post but preserves other targets and failure recovery', async () => {
  const h = setup(), held = deferred();
  h.setRemove(() => held.promise);
  const mutation = h.client.getMutationCache().build(h.client, h.hooks.useDeletePost());
  const execution = mutation.execute('42');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.hooks.canUsePost(h.client, '1', '42'), false);
  assert.equal(h.hooks.canUsePost(h.client, '1', '43'), true);
  assert.equal(h.hooks.canUsePost(h.client, '2', '42'), true);
  for (const [hook, variables] of [
    ['useUpdatePost', { id: '42', data: { content: 'draft' } }],
    ['useToggleReaction', { postId: '42', isLiked: false }],
    ['useToggleBookmark', { postId: '42', isBookmarked: false }],
  ]) assert.throws(() => h.hooks[hook]().mutationFn(variables), /삭제/);
  await h.hooks.useSharedPost('42', true).refetch();
  await h.hooks.usePostImage('42', '5').refetch();
  assert.equal(h.refetches(), 0);
  assert.equal(h.requests.length, 1);
  held.reject(new Error('QA delete failed'));
  await assert.rejects(execution, /QA delete failed/);
  assert.equal(h.hooks.canUsePost(h.client, '1', '42'), true);
  assert.notEqual(h.client.getQueryData(['sns', 'deleted-post', '1', '42']), true);
  assert.equal(h.events.length, 0);
  await h.hooks.useSharedPost('42', true).refetch();
  assert.equal(h.refetches(), 1);
  h.client.clear();
});

test('confirmed deletion survives mutation removal, removes only target resources and allows a fresh session to query', async () => {
  const h = setup();
  const own = [['sns','posts','shared','1','42'], ['sns','posts','image','1','42','5'], ['sns','post-access','1','42'], ['sns','comments','42']];
  const other = ['sns','posts','shared','1','43'];
  for (const key of [...own, other]) h.client.setQueryData(key, { content: 'keep other draft baseline' });
  const mutation = h.client.getMutationCache().build(h.client, h.hooks.useDeletePost());
  await mutation.execute('42');
  h.client.getMutationCache().remove(mutation);
  assert.equal(h.events.length, 1);
  assert.equal(h.events[0].type, 'sns.feed.changed');
  assert.equal(h.events[0].postId, '42');
  assert.equal(h.events[0].deleted, true);
  assert.equal(h.hooks.canUsePost(h.client, '1', '42'), false);
  for (const key of own) assert.equal(h.client.getQueryData(key), undefined);
  assert.deepEqual(h.client.getQueryData(other), { content: 'keep other draft baseline' });
  await h.hooks.useSharedPost('42', true).refetch();
  assert.equal(h.refetches(), 0);
  const fresh = setup();
  assert.equal(fresh.hooks.canUsePost(fresh.client, '1', '42'), true);
  h.client.clear(); fresh.client.clear();
});

test('two delete commands for one target send only one request', async () => {
  const h = setup(), held = deferred(); h.setRemove(() => held.promise);
  const first = h.client.getMutationCache().build(h.client, h.hooks.useDeletePost());
  const execution = first.execute('42');
  await new Promise(resolve => setImmediate(resolve));
  const second = h.client.getMutationCache().build(h.client, h.hooks.useDeletePost());
  await assert.rejects(second.execute('42'), /삭제/);
  assert.equal(h.requests.length, 1);
  held.resolve({}); await execution;
  h.client.clear();
});

test('successful deletion invalidates an observed board feed', async () => {
  const h = setup();
  let ids = ['42', '43'];
  h.setFeed(async () => ({ data: { data: { items: ids.map(id => ({ post: { id } })), nextCursor: null } } }));
  const observer = new InfiniteQueryObserver(h.client, h.hooks.useFeed({ boardId: '7' }));
  const unsubscribe = observer.subscribe(() => {});
  await observer.refetch();
  h.setRemove(async () => { ids = ['43']; return {}; });
  const mutation = h.client.getMutationCache().build(h.client, h.hooks.useDeletePost());
  await mutation.execute('42');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(observer.getCurrentResult().data.pages[0].data.data.items.map(item => item.post.id), ['43']);
  assert.ok(h.requests.filter(request => request.name === 'feed').length >= 2);
  unsubscribe(); h.client.clear();
});

for (const failure of ['first-page', 'later-page']) test(`confirmed deletion is removed when ${failure} refetch fails`, async () => {
  const h = setup();
  let deleted = false;
  const other = { post: { id: '43' }, content: 'preserve this record' };
  const later = { post: { id: '44' } };
  h.setFeed(async ({ cursor }) => {
    if (deleted && (failure === 'first-page' || cursor)) throw new Error('QA feed unavailable');
    const items = cursor ? [later] : deleted ? [other] : [{ post: { id: '42' } }, other];
    return { data: { data: { items, nextCursor: cursor ? null : 'next' } } };
  });
  const observer = new InfiniteQueryObserver(h.client, h.hooks.useFeed({ boardId: '7' }));
  const unsubscribe = observer.subscribe(() => {});
  await observer.refetch(); await observer.fetchNextPage();
  const original = observer.getCurrentResult().data;
  const originalOther = original.pages[0].data.data.items[1];
  h.setRemove(async () => { deleted = true; return {}; });
  const mutation = h.client.getMutationCache().build(h.client, h.hooks.useDeletePost());
  await mutation.execute('42');
  await new Promise(resolve => setImmediate(resolve));
  const result = observer.getCurrentResult();
  assert.equal(result.isError, true);
  assert.deepEqual(result.data.pages.flatMap(page => page.data.data.items.map(item => item.post.id)), ['43', '44']);
  assert.equal(result.data.pages[0].data.data.items[0], originalOther);
  assert.deepEqual(result.data.pageParams, original.pageParams);
  assert.equal(result.data.pages[0].data.data.nextCursor, 'next');
  unsubscribe(); h.client.clear();
});

test('list counts change only when a confirmed deletion removes a cached record', async () => {
  const h = setup();
  const key = ['sns', 'posts', 'list', { page: 1 }];
  const otherKey = ['sns', 'posts', 'list', { page: 2 }];
  const list = { data: { data: [{ id: '42' }, { id: '43' }], meta: { page: 1, limit: 20, total: 21 } } };
  const other = { data: { data: [{ id: '44' }], meta: { page: 2, limit: 20, total: 21 } } };
  h.client.setQueryData(key, list); h.client.setQueryData(otherKey, other);
  h.setRemove(async () => { throw new Error('delete failed'); });
  await assert.rejects(h.client.getMutationCache().build(h.client, h.hooks.useDeletePost()).execute('42'));
  assert.equal(h.client.getQueryData(key), list);
  h.setRemove(async () => ({}));
  await h.client.getMutationCache().build(h.client, h.hooks.useDeletePost()).execute('42');
  const current = h.client.getQueryData(key);
  assert.deepEqual(current.data.data.map(post => post.id), ['43']);
  assert.equal(current.data.meta.page, 1);
  assert.equal(current.data.meta.limit, 20);
  assert.equal(current.data.meta.total, 20);
  assert.equal(h.client.getQueryData(otherKey), other);
  h.client.clear();
});

test('a pre-delete in-flight feed response cannot restore the removed record', async () => {
  const h = setup(), stale = deferred();
  const options = h.hooks.useFeed({ boardId: '7' });
  h.client.setQueryData(options.queryKey, { pages: [{ data: { data: { items: [{ post: { id: '42' } }, { post: { id: '43' } }], nextCursor: null } } }], pageParams: [undefined] });
  let calls = 0;
  h.setFeed(async () => { calls++; if (calls === 1) return stale.promise; throw new Error('new feed unavailable'); });
  const observer = new InfiniteQueryObserver(h.client, options);
  const unsubscribe = observer.subscribe(() => {});
  await new Promise(resolve => setImmediate(resolve));
  await h.client.getMutationCache().build(h.client, h.hooks.useDeletePost()).execute('42');
  stale.resolve({ data: { data: { items: [{ post: { id: '42' } }, { post: { id: '43' } }], nextCursor: null } } });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(observer.getCurrentResult().data.pages[0].data.data.items.map(item => item.post.id), ['43']);
  unsubscribe(); h.client.clear();
});
