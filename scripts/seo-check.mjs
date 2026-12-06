// What search engines get from every page in the sitemap (SEO_BASICS, R4 2026-12-06).
//
// Reads the sitemap, fetches each page as Googlebot does before running any
// script, and checks the HTML: canonical and og:url are the page itself, the
// brand is in the title exactly once, a description and an h1 are there. Prints one line
// per problem and exits with 1 if there was any. Read-only: GET requests only.
//
//   node scripts/seo-check.mjs                      # the live site
//   node scripts/seo-check.mjs http://localhost:3000
//
// On a local server the sitemap still lists https://ellen-soul.com addresses;
// they are fetched from the given base instead, and compared as the live ones.

const LIVE = "https://ellen-soul.com";
const base = (process.argv[2] || LIVE).replace(/\/$/, "");
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const first = (re, s) => {
  const m = re.exec(s);
  return m ? decode(m[1]).trim() : "";
};

async function get(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "manual" });
  return { status: res.status, text: await res.text() };
}

async function audit(liveUrl) {
  const { status, text } = await get(liveUrl.replace(LIVE, base));
  const problems = [];
  if (status !== 200) return [`status ${status}`];
  const head = text.split("</head>")[0];
  const title = first(/<title>([\s\S]*?)<\/title>/, head);
  const description = first(/<meta name="description" content="([^"]*)"/, head);
  const canonical = first(/<link rel="canonical" href="([^"]*)"/, head);
  const ogUrl = first(/<meta property="og:url" content="([^"]*)"/, head);
  const robots = first(/<meta name="robots" content="([^"]*)"/, head);
  const body = text.split("<body")[1] ?? "";
  const h1 = /<h1[\s>]/.test(body);

  if (canonical !== liveUrl) problems.push(`canonical is ${canonical || "missing"}`);
  if (ogUrl !== liveUrl) problems.push(`og:url is ${ogUrl || "missing"}`);
  const brands = (title.match(/Ellen Soul/g) ?? []).length;
  if (brands > 1) problems.push(`brand twice in the title: ${title}`);
  if (!title) problems.push("no title");
  else if (brands === 0) problems.push(`no brand in the title: ${title}`);
  if (description.length < 50) problems.push(`description too short (${description.length})`);
  if (!h1) problems.push("no h1 in the HTML");
  if (/noindex/.test(robots)) problems.push("noindex, yet in the sitemap");
  return problems;
}

const sitemap = (await get(`${base}/sitemap.xml`)).text;
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
if (urls.length === 0) {
  console.error("no URLs in the sitemap");
  process.exit(1);
}

let bad = 0;
for (let i = 0; i < urls.length; i += 4) {
  const batch = urls.slice(i, i + 4);
  const results = await Promise.all(batch.map((u) => audit(u).catch((e) => [`fetch failed: ${e.message}`])));
  batch.forEach((u, k) => {
    for (const p of results[k]) {
      bad++;
      console.log(`${u.replace(LIVE, "")}  ${p}`);
    }
  });
}
console.log(`${urls.length} pages in the sitemap, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
