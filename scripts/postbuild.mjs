// After a build: one page per style, so a shared link opens in that style with its own preview, and a
// full offline copy listed in the service worker.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
// Cloudflare gives each build's own address, https://<build>.<project>.pages.dev. Shared links use the project's.
const site = (process.env.SITE ?? process.env.CF_PAGES_URL?.replace(/^(https:\/\/)[^.]+\.(?=[^.]+\.pages\.dev)/, "$1") ?? "").replace(/\/$/, "");
const STYLES = { arcade: ["Arcade", "#8fd0ff"], comic: ["Comic book", "#ffd400"], "fruit-stand": ["Fruit stand", "#ff5a6e", "fruit"], "toy-synth": ["Toy synth", "#a392ea", "synth"], aquarium: ["Aquarium", "#7fdcdc"], paper: ["Paper binder", "#1d4538"] };
const html = readFileSync("dist/index.html", "utf8");
const page = (path, title, pic, extra = "") => html.replace(/<title>.*?<\/title>/, `<title>${title}</title>
    <meta name="description" content="Goals, habits, tasks, journal and money for 2027. Works offline and saves on your own device." />
    <meta property="og:title" content="${title}" /><meta property="og:description" content="Goals, habits, tasks and joint goals for 2027, in a style that’s fun to open." /><meta property="og:type" content="website" />${site ? `
    <meta property="og:url" content="${site}/${path}" /><meta property="og:image" content="${site}/share/${pic}.jpg" /><meta name="twitter:card" content="summary_large_image" />` : ""}${extra}`);
for (const [path, [name, colour, id = path]] of Object.entries(STYLES))
  writeFileSync(`dist/${path}.html`, page(path, `2027 planner: ${name}`, id, `\n    <meta name="look" content="${id}" />`).replace(/(name="theme-color" content=")[^"]+/, `$1${colour}`));
writeFileSync("dist/index.html", page("", "2027 planner", "paper"));
const files = readdirSync("dist/assets").filter((f) => !/-(vietnamese|devanagari|.*-ext|extra)-|latin-ext|\.woff$/.test(f)).map((f) => `./assets/${f}`);
const list = ["./", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", ...files];
const id = createHash("sha1").update(JSON.stringify(list) + html).digest("hex").slice(0, 10);
writeFileSync("dist/sw.js", readFileSync("public/sw.js", "utf8").replace('"planner-dev"', `"planner-${id}"`).replace("[/* files */]", JSON.stringify(list)));
if (!existsSync("dist/share")) console.warn("No share pictures");
