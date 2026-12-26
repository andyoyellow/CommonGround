import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createNotifier, createRepo } from "../../scripts/record/github.mjs";
import * as f from "../helpers/record-fixtures.mjs";

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_AUTHOR_NAME: "Owner", GIT_AUTHOR_EMAIL: "o@example.com", GIT_COMMITTER_NAME: "Owner", GIT_COMMITTER_EMAIL: "o@example.com" };
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const STATE = "content/record/state.json";
const DOSSIER = "content/dossiers/test-topic.json";

/** A bare remote with one commit, and a fresh clone like the one a workflow gets. */
async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "record-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const [remote, owner, root] = ["remote.git", "owner", "clone"].map((name) => join(dir, name));
  git(dir, "init", "-q", "--bare", "-b", "main", remote);
  git(dir, "clone", "-q", remote, owner);
  git(owner, "checkout", "-q", "-B", "main");
  await mkdir(join(owner, "content/dossiers"), { recursive: true });
  await mkdir(join(owner, "content/record"), { recursive: true });
  await writeFile(join(owner, DOSSIER), JSON.stringify(f.dossier(), null, 2) + "\n");
  await writeFile(join(owner, STATE), JSON.stringify(f.state(), null, 2) + "\n");
  git(owner, "add", "-A");
  git(owner, "commit", "-q", "-m", "start");
  git(owner, "push", "-q", "origin", "main");
  git(dir, "clone", "-q", remote, root);
  return { remote, owner, root };
}
const files = (lastChecked) => ({ [STATE]: JSON.stringify({ ...f.state(), lastChecked }) + "\n" });

test("commits to main as the automation, never as the owner", async (t) => {
  const { remote, root } = await setup(t);
  const repo = createRepo({ root, branch: "main" });
  const { dossiers, state, head } = await repo.read();
  assert.equal(dossiers[0].slug, "test-topic");
  assert.deepEqual(state, f.state());
  assert.equal(await repo.commit(files("x"), "Record checked", head), "ok");
  assert.equal(git(remote, "log", "-1", "--format=%an|%cn|%s", "main"), "github-actions[bot]|github-actions[bot]|Record checked");
  assert.equal((await repo.read()).state.lastChecked, "x");
});

test("a branch that moved is left alone", async (t) => {
  const { remote, owner, root } = await setup(t);
  const repo = createRepo({ root, branch: "main" });
  const { head } = await repo.read();
  await writeFile(join(owner, "note.txt"), "owner work\n");
  git(owner, "add", "-A");
  git(owner, "commit", "-q", "-m", "owner work");
  git(owner, "push", "-q", "origin", "main");
  assert.equal(await repo.commit(files("x"), "Record checked", head), "moved");
  assert.equal(git(remote, "log", "-1", "--format=%s", "main"), "owner work");
  const next = await repo.read();
  assert.equal(next.state.lastChecked, null);
  assert.equal(await repo.commit(files("y"), "Record checked", next.head), "ok");
  assert.equal(git(remote, "show", "main:note.txt"), "owner work");
});

test("a failed push that is not a moved branch is an error", async (t) => {
  const { remote, root } = await setup(t);
  const repo = createRepo({ root, branch: "main" });
  const { head } = await repo.read();
  await writeFile(join(remote, "hooks/pre-receive"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  await assert.rejects(repo.commit(files("x"), "Record checked", head));
});

test("a trial works on its own branch and leaves main alone", async (t) => {
  const { remote, root } = await setup(t);
  const before = git(remote, "rev-parse", "main");
  const repo = createRepo({ root, branch: "record-trial" });
  const { head } = await repo.read();
  assert.equal(await repo.commit(files("t"), "Record checked", head), "ok");
  assert.equal(git(remote, "rev-parse", "main"), before);
  assert.equal((await createRepo({ root, branch: "record-trial" }).read()).state.lastChecked, "t");
});

test("written files are checked with no credentials in reach, then restored", async (t) => {
  const { root } = await setup(t);
  const seen = [];
  const repo = createRepo({
    root, branch: "main",
    env: { ...env, ANTHROPIC_IDENTITY_TOKEN_FILE: "x", GH_TOKEN: "x", ACTIONS_ID_TOKEN_REQUEST_TOKEN: "x" },
    checks: [[process.execPath, ["-e", "const e=process.env; process.exit(e.GH_TOKEN||e.ANTHROPIC_IDENTITY_TOKEN_FILE||e.ACTIONS_ID_TOKEN_REQUEST_TOKEN ? 2 : require('fs').readFileSync('content/record/state.json','utf8').includes('bad') ? 1 : 0)"]]],
    log: (line) => seen.push(line),
  });
  await repo.read();
  await repo.write(files("fine"));
  assert.equal(await repo.verify(), true);
  await repo.write(files("bad"));
  assert.equal(await repo.verify(), false);
  await repo.restore();
  assert.deepEqual(JSON.parse(await readFile(join(root, STATE), "utf8")), f.state());
});

test("only content files can be written", async (t) => {
  const { root } = await setup(t);
  const repo = createRepo({ root, branch: "main" });
  const { head } = await repo.read();
  for (const path of [".github/workflows/x.yml", "content/../package.json", "/etc/x", "content/record/config.json"]) {
    await assert.rejects(repo.write({ [path]: "x" }), /not a record file/);
    await assert.rejects(repo.commit({ [path]: "x" }, "m", head), /not a record file/);
  }
});

test("waits for the live site to show the new check", async () => {
  const answers = [new Error("offline"), { ok: false }, { ok: true, json: async () => ({ lastChecked: "old" }) }, { ok: true, json: async () => ({ lastChecked: "new" }) }];
  let waits = 0;
  const options = { root: ".", branch: "main", siteUrl: "https://site.test", wait: async () => waits++ };
  const fetchPage = async (url) => {
    assert.match(url, /^https:\/\/site\.test\/record-status\.json\?/);
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return answer;
  };
  assert.equal(await createRepo({ ...options, fetchPage }).confirmLive("new"), true);
  assert.equal(waits, 3);
  waits = 0;
  assert.equal(await createRepo({ ...options, fetchPage: async () => ({ ok: false }) }).confirmLive("new"), false);
  assert.equal(waits * 20, 600);
});

test("notices share one issue and cannot mention people", async () => {
  const calls = [];
  const notifier = (existing) => createNotifier({
    repository: "owner/site",
    run: async (command, args) => (calls.push([command, ...args]), args[1] === "list" ? JSON.stringify(existing) : ""),
  });
  await notifier([])({ key: "k", text: "Hello @someone `code`" });
  assert.deepEqual(calls[1].slice(0, 3), ["gh", "issue", "create"]);
  assert.ok(calls[1].includes("owner"), "the owner is assigned, so GitHub tells them");
  assert.ok(!calls[1].some((arg) => arg.includes("@someone")));
  calls.length = 0;
  const mine = { number: 7, title: "Record updater", author: { login: "app/github-actions" } };
  await notifier([{ ...mine, number: 6, author: { login: "stranger" } }, mine])({ key: "k", text: "Hi" });
  assert.deepEqual(calls[1].slice(0, 4), ["gh", "issue", "comment", "7"]);
});
