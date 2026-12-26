import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkConfig, parseCommand, probeUrls, refreshIdentityToken, runCommand } from "../../scripts/record/publish.mjs";
import { applyChange } from "../../scripts/record/apply.mjs";
import * as f from "../helpers/record-fixtures.mjs";

const ID = "aaaaaaaaaaaa";
const changed = applyChange(f.dossier(), f.change(), { date: "2026-12-26", id: ID });

function world({ dossier = changed, state = f.state(), verifies = true, moved = 0 } = {}) {
  const log = { commits: [], order: [], paused: [], synced: 0, restored: 0, runs: 0 };
  const deps = {
    now: () => new Date("2026-12-27T20:00:00Z"),
    repo: {
      read: async () => ({ dossiers: [structuredClone(dossier)], state: structuredClone(state), head: "h" }),
      write: async () => {}, verify: async () => verifies, restore: async () => log.restored++,
      commit: async (files, message) => (moved-- > 0 ? "moved" : (log.commits.push({ files, message }), "ok")),
    },
    service: { setPaused: async (value) => (log.order.push("pause"), log.paused.push(value)), syncStartMessage: async () => (log.order.push("sync"), log.synced++), startRun: async () => (log.order.push("run"), log.runs++, "s1") },
  };
  return { log, run: (command) => runCommand(command, deps) };
}
const savedState = (log) => JSON.parse(log.commits[0].files["content/record/state.json"]);

test("only known commands and real change ids are accepted", () => {
  assert.deepEqual(parseCommand(["publish"]), { action: "publish" });
  assert.deepEqual(parseCommand(["publish", ""]), { action: "publish" });
  assert.deepEqual(parseCommand(["undo", ID]), { action: "undo", id: ID });
  assert.deepEqual(parseCommand(["planted"]), { action: "planted" });
  for (const args of [[], ["deploy"], ["undo"], ["undo", "x; rm -rf /"], ["undo", ID.toUpperCase()], ["undo", `${ID}\n`]]) assert.throws(() => parseCommand(args));
});

test("undo restores the text, saves the block and refreshes the next run", async () => {
  const w = world();
  await w.run({ action: "undo", id: ID });
  assert.equal(w.log.commits[0].message, `Undo record change ${ID}`);
  const dossier = JSON.parse(w.log.commits[0].files["content/dossiers/test-topic.json"]);
  assert.equal(dossier.documented[0].text, f.dossier().documented[0].text);
  assert.equal(savedState(w.log).undone.length, 1);
  assert.equal(w.log.synced, 1);
});

test("undo explains an unknown id and never saves a broken site", async () => {
  await assert.rejects(world().run({ action: "undo", id: "bbbbbbbbbbbb" }), /no published change/i);
  const broken = world({ verifies: false });
  await assert.rejects(broken.run({ action: "undo", id: ID }), /tests or build/);
  assert.equal(broken.log.commits.length, 0);
  assert.equal(broken.log.restored, 1);
});

test("pause and resume change the schedule and the saved state", async () => {
  const pause = world();
  await pause.run({ action: "pause" });
  assert.deepEqual(pause.log.paused, [true]);
  assert.equal(savedState(pause.log).paused, "owner");
  const resume = world({ state: { ...f.state(), paused: "owner" }, moved: 1 });
  await resume.run({ action: "resume" });
  assert.deepEqual(resume.log.paused, [false]);
  assert.equal(savedState(resume.log).paused, null);
  const already = world();
  await already.run({ action: "resume" });
  assert.equal(already.log.commits.length, 0, "nothing to save");
});

test("run starts one check", async () => {
  const w = world();
  await w.run({ action: "run" });
  assert.equal(w.log.runs, 1);
});

test("a check never starts from an old copy of the record", async () => {
  const started = world();
  await started.run({ action: "run" });
  assert.deepEqual(started.log.order, ["sync", "run"]);
  const resumed = world();
  await resumed.run({ action: "resume" });
  assert.deepEqual(resumed.log.order, ["sync", "pause"]);
});

test("live mode needs a start date, so trial runs are never published", () => {
  checkConfig({ mode: "trial", startAfter: null });
  checkConfig({ mode: "live", startAfter: "2027-01-05T00:00:00Z" });
  for (const startAfter of [null, undefined, "soon"]) assert.throws(() => checkConfig({ mode: "live", startAfter }), /startAfter/);
  assert.throws(() => checkConfig({ mode: "Live", startAfter: null }), /mode/);
});

test("the probe covers one web page and one PDF", () => {
  const dossier = f.dossier();
  dossier.sources.push({ ...dossier.sources[0], id: "p", url: "https://www.uscourts.gov/a.pdf" });
  assert.deepEqual(probeUrls([dossier]), [f.CRS, "https://www.uscourts.gov/a.pdf"]);
});

test("the sign-in token is saved privately and never printed", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "token-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "jwt");
  const env = { ACTIONS_ID_TOKEN_REQUEST_URL: "https://token.test/x?y=1", ACTIONS_ID_TOKEN_REQUEST_TOKEN: "secret", ANTHROPIC_IDENTITY_TOKEN_FILE: file };
  await refreshIdentityToken(env, async (url, { headers }) => {
    assert.equal(url, "https://token.test/x?y=1&audience=https://api.anthropic.com");
    assert.equal(headers.Authorization, "Bearer secret");
    return { ok: true, json: async () => ({ value: "jwt-value" }) };
  });
  assert.equal(await readFile(file, "utf8"), "jwt-value");
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  await assert.rejects(refreshIdentityToken(env, async () => ({ ok: false, status: 403 })), (error) => /403/.test(error.message) && !error.message.includes("secret"));
});

test("the workflow runs one at a time, on main, with pinned actions and no inline inputs", async () => {
  const text = await readFile(new URL("../../.github/workflows/record-updater.yml", import.meta.url), "utf8");
  for (const [, ref] of text.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/);
  assert.match(text, /cron: "23 \*\/3 \* \* \*"/);
  assert.match(text, /group: record-updater\n\s+cancel-in-progress: false\n\s+queue: max/);
  assert.match(text, /permissions:\n\s+contents: write[^\n]*\n\s+id-token: write[^\n]*\n\s+issues: write/);
  assert.match(text, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(text, /npm ci --ignore-scripts/);
  assert.ok(!/secrets\./.test(text), "no stored keys");
  for (const [, script] of text.matchAll(/run: (.*(?:\n {10,}.*)*)/g)) assert.ok(!script.includes("${{"), "inputs reach the shell only through env");
});
