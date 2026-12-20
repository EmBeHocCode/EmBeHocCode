import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { branchCommits, fetchActivity, recentCommits } from './activity.mjs';
import { fetchAvatar } from './avatar.mjs';

const page = 'pageInfo { hasNextPage endCursor }';
const languageFields = `edges { size node { name } } ${page}`;
const branchFields = `
  ${page}
  nodes {
    name
    target {
      ... on Commit {
        history(first: 8) {
          nodes { oid messageHeadline committedDate author { name user { login } } committer { name user { login } } }
        }
      }
    }
  }`;
const branchQuery = `
  query MoreBranches($id: ID!, $after: String!) {
    node(id: $id) {
      ... on Repository {
        refs(first: 20, after: $after, refPrefix: "refs/heads/") { ${branchFields} }
      }
    }
  }`;
const profileQuery = `
  query Profile($login: String!, $after: String, $first: Boolean!) {
    user(login: $login) {
      followers @include(if: $first) { totalCount }
      contributionsCollection @include(if: $first) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
      repositories(first: 50, after: $after, privacy: PUBLIC, ownerAffiliations: [OWNER]) {
        ${page}
        nodes {
          id
          nameWithOwner
          isFork
          refs(first: 20, refPrefix: "refs/heads/") { ${branchFields} }
          stargazerCount
          languages(first: 100) { ${languageFields} }
        }
      }
    }
  }`;
const languageQuery = `
  query MoreLanguages($id: ID!, $after: String!) {
    node(id: $id) {
      ... on Repository { languages(first: 100, after: $after) { ${languageFields} } }
    }
  }`;
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

function nextCursor({ hasNextPage, endCursor }) {
  if (hasNextPage && !endCursor) throw new Error('GitHub omitted a pagination cursor.');
  return hasNextPage ? endCursor : null;
}

export async function fetchProfile(username, token, request = fetch) {
  async function graphql(query, variables) {
    const response = await request('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`GitHub GraphQL returned HTTP ${response.status}.`);
    const { data, errors } = await response.json();
    if (errors?.length) throw new Error(errors.map(error => error.message).join('\n'));
    return data;
  }

  const languages = new Map();
  let recent = [];
  let stars = 0, repos = 0, after = null, activity, followers;
  do {
    const { user } = await graphql(profileQuery, { login: username, after, first: !after });
    if (!user) throw new Error(`GitHub user ${username} was not found.`);
    if (!after) {
      activity = user.contributionsCollection;
      followers = user.followers.totalCount;
    }
    for (const repo of user.repositories.nodes) {
      stars += repo.stargazerCount;
      repos++;
      let refs = repo.refs;
      while (refs) {
        recent = recentCommits(recent,branchCommits(username,repo,refs.nodes));
        const cursor = nextCursor(refs.pageInfo);
        if (!cursor) break;
        const {node} = await graphql(branchQuery,{id:repo.id,after:cursor});
        refs = node.refs;
      }
      let connection = repo.languages;
      while (true) {
        for (const { node, size } of connection.edges) {
          languages.set(node.name, (languages.get(node.name) ?? 0) + size);
        }
        const cursor = nextCursor(connection.pageInfo);
        if (!cursor) break;
        const { node } = await graphql(languageQuery, { id: repo.id, after: cursor });
        connection = node.languages;
      }
    }
    after = nextCursor(user.repositories.pageInfo);
  } while (after);

  const days = activity.contributionCalendar.weeks.flatMap(week =>
    week.contributionDays.map(({ date, contributionCount, contributionLevel }) => {
      const level = levels.indexOf(contributionLevel);
      if (level < 0) throw new Error(`Unexpected contribution level ${contributionLevel}.`);
      return { date, count: contributionCount, level };
    })
  );
  return {
    username,
    totalContributions:activity.contributionCalendar.totalContributions,
    commits: activity.totalCommitContributions,
    prs: activity.totalPullRequestContributions,
    issues: activity.totalIssueContributions,
    stars, repos, followers,
    languages: Object.fromEntries(languages),
    days, recent,
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('No GITHUB_TOKEN. Skipping fetch. Render will use cached data or labeled samples.');
    return;
  }
  const { username } = JSON.parse(await readFile(new URL('./config.json', import.meta.url), 'utf8'));
  const [data,avatar,events] = await Promise.all([
    fetchProfile(username,token), fetchAvatar(username), fetchActivity(username,token),
  ]);
  data.recent = recentCommits(data.recent,events);
  data.avatar = avatar.toString('base64');
  const directory = new URL('./data/', import.meta.url);
  await mkdir(directory, { recursive: true });
  // Keep the previous snapshot intact if a request or write fails.
  const temp = new URL(`github-${process.pid}.tmp`, directory);
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n');
  await rename(temp, new URL('github.json', directory));
  console.log(`Fetched ${data.days.length} calendar days and ${data.repos} public repos for @${username}.`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
