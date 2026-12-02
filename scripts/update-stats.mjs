// Updates the stats block in README.md between <!-- STATS:START --> and <!-- STATS:END -->.
// Uses STATS_TOKEN (a personal access token, includes private contributions) or falls back to GITHUB_TOKEN.
import { readFile, writeFile } from "node:fs/promises";

const USER = process.env.GH_USER || "muhammedaslan34";
const TOKEN = process.env.STATS_TOKEN || process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error("No token: set STATS_TOKEN or GITHUB_TOKEN");

const to = new Date();
const from = new Date(to);
from.setFullYear(from.getFullYear() - 1);
const fromDay = from.toISOString().slice(0, 10);

async function gql(query, variables = {}) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

const contrib = await gql(
  `query($login:String!,$from:DateTime!,$to:DateTime!){
    user(login:$login){ contributionsCollection(from:$from,to:$to){ contributionCalendar{ totalContributions } } }
  }`,
  { login: USER, from: from.toISOString(), to: to.toISOString() }
);
const contributions = contrib.user.contributionsCollection.contributionCalendar.totalContributions;

const prs = await gql(
  `query($q:String!){ search(query:$q, type:ISSUE, first:1){ issueCount } }`,
  { q: `author:${USER} is:pr is:merged merged:>=${fromDay}` }
);
const mergedPRs = prs.search.issueCount;

let newRepos = 0, originals = 0, cursor = null, done = false;
while (!done) {
  const d = await gql(
    `query($login:String!,$after:String){
      user(login:$login){ repositories(first:100, after:$after, ownerAffiliations:OWNER,
        orderBy:{field:CREATED_AT, direction:DESC}){
        pageInfo{ hasNextPage endCursor } nodes{ createdAt isFork } } }
    }`,
    { login: USER, after: cursor }
  );
  const page = d.user.repositories;
  for (const r of page.nodes) {
    if (new Date(r.createdAt) < from) { done = true; break; }
    newRepos++;
    if (!r.isFork) originals++;
  }
  if (!page.pageInfo.hasNextPage) done = true;
  cursor = page.pageInfo.endCursor;
}

const fmt = (n) => n.toLocaleString("en-US");
const updated = to.toISOString().slice(0, 10);
const block = `<!-- STATS:START -->
<div align="center">

| 🟩 Contributions | 🔀 Pull requests merged | 📦 New repositories | 🛠️ Original projects |
|:---:|:---:|:---:|:---:|
| **${fmt(contributions)}** | **${fmt(mergedPRs)}** | **${fmt(newRepos)}** | **${fmt(originals)}** |

<sub>Last 12 months · updated automatically on ${updated}</sub>

</div>
<!-- STATS:END -->`;

const readme = await readFile("README.md", "utf8");
const next = readme.replace(/<!-- STATS:START -->[\s\S]*?<!-- STATS:END -->/, block);
if (next === readme) console.log("Stats unchanged");
await writeFile("README.md", next);
console.log({ contributions, mergedPRs, newRepos, originals });
