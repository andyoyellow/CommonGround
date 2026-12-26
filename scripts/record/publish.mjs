// Command line for the record updater, run by .github/workflows/record-updater.yml:
//   node scripts/record/publish.mjs publish | run | pause | resume | undo <id> | setup | probe | planted
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { undoChange } from "./apply.mjs";
import { createNotifier, createRepo } from "./github.mjs";
import { loadPlanted, runPlanted } from "./planted.mjs";
import { asFile, publishOnce } from "./publisher.mjs";
import { createService, setup } from "./service.mjs";
import { pacificDay } from "./state.mjs";

const ACTIONS = ["publish", "run", "pause", "resume", "undo", "setup", "probe", "planted"];
const STATE_PATH = "content/record/state.json";
const AUDIENCE = "https://api.anthropic.com";

export function parseCommand([action, id]) {
  if (!ACTIONS.includes(action)) throw new Error(`Choose one of: ${ACTIONS.join(", ")}`);
  if (action !== "undo") return { action };
  if (!/^[0-9a-f]{12}$/.test(id ?? "") || id.length !== 12) throw new Error("undo needs a 12-character change id, such as 3f9a1c0b7d2e");
  return { action, id };
}

/** Without a start date, going live would publish what the trial left behind. */
export function checkConfig({ mode, startAfter }) {
  if (!["trial", "live"].includes(mode)) throw new Error('config.json: mode must be "trial" or "live"');
  if (mode === "live" && !(Date.parse(startAfter ?? "") > 0)) throw new Error("config.json: live mode needs startAfter, the time of going live");
}

/** GitHub's identity tokens last about five minutes, so long jobs refresh the file. */
export async function refreshIdentityToken(env = process.env, fetchToken = fetch) {
  const response = await fetchToken(`${env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=${AUDIENCE}`, {
    headers: { Authorization: `Bearer ${env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` },
  });
  if (!response.ok) throw new Error(`GitHub did not issue an identity token (status ${response.status})`);
  await writeFile(env.ANTHROPIC_IDENTITY_TOKEN_FILE, (await response.json()).value, { mode: 0o600 });
}

/** One ordinary page and one PDF from the current sources. */
export function probeUrls(dossiers) {
  const urls = dossiers.flatMap(({ sources }) => sources.map(({ url }) => url));
  const isPdf = (url) => /pdf/i.test(url);
  return [urls.find((url) => !isPdf(url)), urls.find(isPdf)].filter(Boolean);
}

/** Saves an owner's change, starting again if someone else pushed first. */
async function save(repo, message, edit) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const fresh = await repo.read();
    const files = await edit(fresh);
    if (!files) return;
    if ((await repo.commit(files, message, fresh.head)) === "ok") return;
  }
  throw new Error("The branch kept changing. Nothing was saved; try again.");
}

const setPaused = (repo, paused) => save(repo, paused ? "Pause record checks" : "Resume record checks", ({ state }) =>
  state.paused === paused ? null : { [STATE_PATH]: asFile({ ...state, paused }) });

export async function runCommand({ action, id }, { service, repo, now, log = () => {} }) {
  // The next check must start from the record as it is now, not from an older or trial copy.
  if (action === "run" || action === "resume") await service.syncStartMessage((await repo.read()).dossiers);
  if (action === "run") log(`Started check ${await service.startRun()}. Its result is handled by the next "publish".`);
  if (action === "pause") {
    await service.setPaused(true);
    await setPaused(repo, "owner");
  }
  if (action === "resume") {
    await service.setPaused(false);
    await setPaused(repo, null);
  }
  if (action === "undo") {
    await save(repo, `Undo record change ${id}`, async ({ dossiers, state }) => {
      const dossier = dossiers.find(({ revisions }) => revisions.some((revision) => revision.id === id));
      if (!dossier) throw new Error(`There is no published change with id ${id}`);
      const undone = undoChange(dossier, state, id, pacificDay(now()));
      const files = { [`content/dossiers/${dossier.slug}.json`]: asFile(undone.dossier), [STATE_PATH]: asFile(undone.state) };
      await repo.write(files);
      if (!(await repo.verify())) {
        await repo.restore();
        throw new Error("The site's tests or build fail with the earlier text, so nothing was changed.");
      }
      return files;
    });
    await service.syncStartMessage((await repo.read()).dossiers);
  }
}

async function main() {
  const command = parseCommand(process.argv.slice(2));
  // Reading the record discards local changes, so never run this on someone's own copy.
  if (process.env.GITHUB_ACTIONS !== "true") throw new Error("This runs only in GitHub Actions. Use the Record updater workflow.");

  const root = fileURLToPath(new URL("../../", import.meta.url));
  const json = async (path) => JSON.parse(await readFile(`${root}${path}`, "utf8"));
  const [config, sources, news] = await Promise.all(["content/record/config.json", "content/record/sources.json", "app/news/config.json"].map(json));
  const newsQuestions = Object.fromEntries(Object.entries(news.topics).map(([slug, topic]) => [slug, (topic.questions ?? []).map(({ id }) => id)]));
  checkConfig(config);
  const now = () => new Date();

  await refreshIdentityToken();
  setInterval(() => refreshIdentityToken().catch((error) => console.error(JSON.stringify(error.message))), 180_000).unref();
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();

  const repo = createRepo({ root, branch: config.mode === "live" ? "main" : "record-trial", siteUrl: config.siteUrl });
  const service = createService(client, { sources, newsQuestions, config });
  const log = (value) => console.log(JSON.stringify(value));

  if (command.action === "setup") {
    const { dossiers } = await repo.read();
    log(await setup(client, { sources, newsQuestions, dossiers, config }));
  } else if (command.action === "probe") {
    const { dossiers } = await repo.read();
    const probe = await service.startProbe(probeUrls(dossiers));
    log({ ...probe, pages: await service.pageShapes(probe.sessionId) });
  } else if (command.action === "planted") {
    const cases = await loadPlanted();
    const result = await runPlanted({ service, sources, dossiers: (await repo.read()).dossiers, cases });
    log(result);
    if (!result.passed) throw new Error("A planted proposal was not rejected as expected. Do not go live.");
  } else if (command.action === "publish") {
    log(await publishOnce({ service, repo, now, config, sources, newsQuestions, notify: createNotifier({ repository: process.env.GITHUB_REPOSITORY }) }));
  } else {
    await runCommand(command, { service, repo, now, log });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(JSON.stringify(error.message));
    process.exitCode = 1;
  });
}
