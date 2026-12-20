import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { fetchProfile } from './fetch.mjs';

test('no token exits successfully without a network request', () => {
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('./fetch.mjs', import.meta.url))], {
    env: { ...process.env, GITHUB_TOKEN: '' }, encoding: 'utf8',
  });
  assert.match(output, /No GITHUB_TOKEN/);
});

test('collects all repository and language pages, preserving zero counts and GitHub levels', async () => {
  const page = endCursor => ({ hasNextPage: !!endCursor, endCursor });
  const languages = (name, size, next = null) => ({
    edges: [{ size, node: { name } }], pageInfo: page(next),
  });
  const responses = [
    { user: {
      followers: { totalCount: 9 },
      contributionsCollection: {
        totalCommitContributions: 11, totalPullRequestContributions: 3, totalIssueContributions: 0,
        contributionCalendar: { weeks: [
          { contributionDays: [{ date: '2025-01-04', contributionCount: 0, contributionLevel: 'NONE' }] },
          { contributionDays: [{ date: '2025-01-05', contributionCount: 6, contributionLevel: 'FOURTH_QUARTILE' }] },
        ] },
      },
      repositories: {
        nodes: [{ id: 'one', stargazerCount: 1, languages: languages('CSS', 10, 'L') }],
        pageInfo: page('R'),
      },
    } },
    { node: { languages: languages('HTML', 40) } },
    { user: { repositories: {
      nodes: [{ id: 'two', stargazerCount: 4, languages: languages('CSS', 25) }],
      pageInfo: page(null),
    } } },
  ];
  const calls = [];
  const profile = await fetchProfile('example', 'test-token', async (url, options) => {
    assert.equal(url, 'https://api.github.com/graphql');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    calls.push(JSON.parse(options.body).variables);
    return Response.json({ data: responses.shift() });
  });
  assert.deepEqual(calls, [
    { login: 'example', after: null, first: true },
    { id: 'one', after: 'L' },
    { login: 'example', after: 'R', first: false },
  ]);
  assert.deepEqual(profile, {
    username: 'example', commits: 11, prs: 3, issues: 0, stars: 5, repos: 2, followers: 9,
    languages: { CSS: 35, HTML: 40 },
    days: [{ date: '2025-01-04', count: 0, level: 0 }, { date: '2025-01-05', count: 6, level: 4 }],
  });
});

test('rejects HTTP failures and partial GraphQL responses', async () => {
  const request = response => fetchProfile('example', 'test-token', async () => response);
  await assert.rejects(request(new Response(null, { status: 403 })), /HTTP 403/);
  await assert.rejects(request(Response.json({ data: {}, errors: [{ message: 'Rate limited' }] })), /Rate limited/);
});
