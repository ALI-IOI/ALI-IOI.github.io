// Shows data/activity.json, which tools/activity.mjs writes from GitHub's public API once a day.
const $ = (id) => document.getElementById(id), say = (t) => { $("said").textContent = t; };
const el = (tag, text = "") => { const e = document.createElement(tag); e.textContent = text; return e; };
const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const REPO = /^[A-Za-z0-9._-]{1,100}$/, SHA = /^[0-9a-f]{40}$/;

async function show() {
  const r = await fetch("data/activity.json");
  if (!r.ok) throw new Error(r.status);
  const data = await r.json();
  if (!data.generated) { say("The list has not been filled yet. It fills itself once the site is published and the daily job has run."); return; }
  say(`Read from GitHub on ${day(data.generated)}.`);
  $("repos").append(...data.repos.filter((x) => REPO.test(x.name)).map((x) => {
    const box = el("section"), h = el("h2"), a = el("a", x.name), list = el("ul");
    a.href = `https://github.com/ALI-IOI/${x.name}`; h.append(a);
    list.append(...x.commits.filter((c) => SHA.test(c.sha)).map((c) => {
      const li = el("li"), link = el("a", c.message);
      link.href = `https://github.com/ALI-IOI/${x.name}/commit/${c.sha}`; li.append(link, ` ${day(c.date)}`); return li;
    }));
    box.append(h, list); return box;
  }));
}
show().catch(() => say("The list could not be loaded. The commits are on github.com/ALI-IOI."));
