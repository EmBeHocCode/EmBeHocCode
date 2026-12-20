import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchActivity } from './activity.mjs';

const user = { login: 'Meow' };
const sha = n => n.toString(16).padStart(40, '0');
function commit(n, repo = 'Meow/demo') {
  return {
    sha: sha(n), author: user, repository: { full_name: repo, private: false },
    commit: { message: 'Change ' + n + '\nDetails', committer: { date: new Date(n*1000).toISOString() } },
  };
}
function push(n, repo = 'Meow/demo') {
  return { type: 'PushEvent', public: true, actor: user, repo: { name: repo },
    payload: { ref: 'refs/heads/dev/ui', head: sha(n) } };
}

test('combines public search and branch pushes, deduplicates and keeps six newest commit dates', async () => {
  const items = [1, 2, 3, 4, 5, 6].map(n => commit(n));
  const result = await fetchActivity('meow', 'test-token', async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    const { pathname, searchParams } = new URL(url);
    if (pathname === '/search/commits') {
      assert.equal(searchParams.get('q'), 'author:meow is:public');
      assert.equal(searchParams.get('sort'), 'committer-date');
      return Response.json({ items, total_count: items.length });
    }
    if (pathname === '/users/meow/events/public') return Response.json([push(7), push(7), push(6)]);
    assert.equal(pathname, '/repos/Meow/demo/commits/' + sha(7));
    return Response.json({ ...commit(7), author: null });
  });
  assert.deepEqual(result.map(row => row.sha), [7, 6, 5, 4, 3, 2].map(sha));
  assert.deepEqual(result[0], { sha: sha(7), repo: 'Meow/demo', message: 'Change 7',
    date: '1970-01-01T00:00:07.000Z', branch: 'dev/ui', pushed: true });
  assert.equal(result[1].branch, 'dev/ui');
  assert.equal(result[2].branch, null);
});

test('ignores private repositories, unverified people, stale refs, bots and workflow noise', async () => {
  const privateCommit = commit(1);
  privateCommit.repository.private = true;
  const automation = commit(3, 'Meow/Meow');
  automation.commit.message = 'chore: refresh profile cards';
  const items = [privateCommit, { ...commit(2), author: { login: 'visitor' } }, automation,
    { ...commit(4), committer: { type: 'Bot' } }];
  const events = [{ ...push(1), public: false }, { ...push(2), actor: { login: 'visitor' } },
    push(5, 'Meow/archive'), push(6, 'Meow/vanished'), push(7, 'Meow/branch')];
  const result = await fetchActivity('Meow', '', async (url, options) => {
    assert.ok(!options.headers.Authorization);
    const { pathname } = new URL(url);
    if (pathname === '/search/commits') return Response.json({ items, total_count: items.length });
    if (pathname === '/users/Meow/events/public') return Response.json(events);
    if (pathname === '/repos/Meow/archive') return Response.json({ private: true });
    if (pathname === '/repos/Meow/vanished') return new Response(null, { status: 404 });
    if (pathname === '/repos/Meow/branch') return Response.json({ private: false });
    assert.equal(pathname, '/repos/Meow/branch/commits/' + sha(7));
    return Response.json({ ...commit(7), author: { login: 'github-actions[bot]' } });
  });
  assert.deepEqual(result, []);
});

test('search paginates when the first page does not yield enough human commits', async () => {
  const result = await fetchActivity('Meow', '', async url => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith('/events/public')) return Response.json([]);
    const items = searchParams.get('page') === '1'
      ? Array.from({ length: 100 }, (_, i) => ({ ...commit(i), author: null }))
      : [commit(102, 'other/public')];
    return Response.json({ items, total_count: 101 });
  });
  assert.equal(result[0].repo, 'other/public');
});

test('fails on API errors rather than publishing an empty feed', async () => {
  await assert.rejects(fetchActivity('Meow', '', async () => new Response(null, { status: 503 })), /HTTP 503/);
});
