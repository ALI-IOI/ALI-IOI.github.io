// Writes data/activity.json: the latest commits of the four public repositories, from GitHub's public API.
// Run once a day by .github/workflows/activity.yml, or by hand: node tools/activity.mjs
import fs from "node:fs";

const REPOS = ["CAFETERIA-PRE-ORDER-SYSTEM", "INFINITE-APPROXIMATION", "RIHITOS-JOURNAL", "ALI-IOI.github.io"];   // only these, all public
const headers = { accept: "application/vnd.github+json", "user-agent": "site-activity" };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

// The first line of each message only: no names, no addresses.
export function tidy(name, commits) {
  return { name, commits: commits
    .filter((c) => /^[0-9a-f]{40}$/.test(c.sha) && !Number.isNaN(Date.parse(c.commit?.committer?.date)) && !/^Recent work: /.test(c.commit.message))
    .slice(0, 6).map((c) => ({ sha: c.sha, date: c.commit.committer.date, message: c.commit.message.split("\n")[0].slice(0, 140) })) };
}

if (process.argv[1] === import.meta.filename) {
  const repos = [];
  for (const name of REPOS) {
    const r = await fetch(`https://api.github.com/repos/ALI-IOI/${name}/commits?per_page=12`, { headers, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${name}: GitHub answered ${r.status}`);   // the old file stays
    repos.push(tidy(name, await r.json()));
  }
  const file = new URL("../data/activity.json", import.meta.url), old = JSON.parse(fs.readFileSync(file, "utf8"));
  if (JSON.stringify(old.repos) === JSON.stringify(repos)) console.log("Nothing new");
  else { fs.writeFileSync(file, `${JSON.stringify({ generated: new Date().toISOString(), repos }, null, 1)}\n`); console.log("data/activity.json written"); }
}
