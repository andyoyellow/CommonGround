// Everything the publisher does to git and GitHub. Commands always take
// argument lists, never a shell string, because messages can hold agent text.
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";

const exec = promisify(execFile);
const BOT = { name: "github-actions[bot]", email: "41898282+github-actions[bot]@users.noreply.github.com" };
const RECORD_FILE = /^content\/(dossiers\/[a-z0-9-]+|record\/state|record\/trial\/[A-Za-z0-9_-]+)\.json$/;
const SECRET = /^(ANTHROPIC_|GH_|GITHUB_TOKEN|ACTIONS_)/;
const POLL_SECONDS = 20;
const POLLS = 30;
const ISSUE_TITLE = "Record updater";

const DEFAULT_CHECKS = [["npm", ["test"]], ["npm", ["run", "lint"]], ["npx", ["--no-install", "tsc", "--noEmit"]]];

/**
 * A working copy that the publisher fully owns. `read` discards local changes,
 * so only use this on a disposable checkout.
 */
export function createRepo({ root, branch, siteUrl, env = process.env, checks = DEFAULT_CHECKS, log = console.log, wait = () => sleep(POLL_SECONDS * 1000), fetchPage = fetch }) {
  const git = async (...args) => (await exec("git", args, { cwd: root, env, maxBuffer: 64 * 1024 * 1024 })).stdout.trim();
  const remoteHead = async () => (await git("ls-remote", "origin", `refs/heads/${branch}`)).split(/\s/)[0];

  async function write(files) {
    for (const path of Object.keys(files)) if (!RECORD_FILE.test(path)) throw new Error(`${path} is not a record file`);
    for (const [path, text] of Object.entries(files)) {
      await mkdir(dirname(join(root, path)), { recursive: true });
      await writeFile(join(root, path), text);
    }
  }

  return {
    write,

    /** The newest saved record. `head` is "" when the branch does not exist yet. */
    async read() {
      const head = await remoteHead();
      const start = head ? branch : "main";
      await git("fetch", "--quiet", "origin", `+refs/heads/${start}:refs/remotes/origin/${start}`);
      await git("checkout", "--quiet", "--force", "-B", branch, "--no-track", `refs/remotes/origin/${start}`);
      const dir = join(root, "content/dossiers");
      const names = (await readdir(dir)).filter((name) => name.endsWith(".json")).sort();
      const dossiers = await Promise.all(names.map(async (name) => JSON.parse(await readFile(join(dir, name), "utf8"))));
      const state = JSON.parse(await readFile(join(root, "content/record/state.json"), "utf8"));
      return { dossiers, state, head };
    },

    /** Runs the site's own checks on the written files, with no credentials in the environment. */
    async verify() {
      const safeEnv = Object.fromEntries(Object.entries(env).filter(([key]) => !SECRET.test(key)));
      for (const [command, args] of checks) {
        try {
          await exec(command, args, { cwd: root, env: safeEnv, maxBuffer: 64 * 1024 * 1024 });
        } catch {
          log(`Check failed: ${command} ${args[0]}`);
          return false;
        }
      }
      return true;
    },

    async restore() {
      await git("reset", "--quiet", "--hard");
    },

    /** Saves and pushes. "moved" means someone else pushed first; nothing was changed. */
    async commit(files, message, head) {
      await write(files);
      await git("add", "--", ...Object.keys(files));
      const as = ["-c", `user.name=${BOT.name}`, "-c", `user.email=${BOT.email}`];
      const authored = { ...env, GIT_AUTHOR_NAME: BOT.name, GIT_AUTHOR_EMAIL: BOT.email, GIT_COMMITTER_NAME: BOT.name, GIT_COMMITTER_EMAIL: BOT.email };
      await exec("git", [...as, "commit", "--quiet", "-m", message], { cwd: root, env: authored });
      try {
        await git("push", "--quiet", "origin", `HEAD:refs/heads/${branch}`);
        return "ok";
      } catch (error) {
        if ((await remoteHead()) !== head) return "moved";
        throw error;
      }
    },

    async confirmLive(lastChecked) {
      for (let i = 0; i < POLLS; i++) {
        try {
          const response = await fetchPage(`${siteUrl}/record-status.json?t=${Date.now()}`);
          if (response.ok && (await response.json()).lastChecked === lastChecked) return true;
        } catch {
          // Offline or mid-deploy: try again.
        }
        await wait();
      }
      return false;
    },
  };
}

/** Adds each notice to one open issue. Agent text cannot mention people there. */
export function createNotifier({ repository, run = async (command, args) => (await exec(command, args)).stdout }) {
  const [owner] = repository.split("/");
  return async ({ text }) => {
    const body = text.replaceAll("@", "@\u200b");
    const open = JSON.parse(await run("gh", ["issue", "list", "--repo", repository, "--state", "open", "--search", `in:title "${ISSUE_TITLE}"`, "--json", "number,title,author"]));
    const issue = open.find(({ title, author }) => title === ISSUE_TITLE && /^(app\/)?github-actions(\[bot\])?$/.test(author.login));
    if (issue) await run("gh", ["issue", "comment", String(issue.number), "--repo", repository, "--body", body]);
    else await run("gh", ["issue", "create", "--repo", repository, "--title", ISSUE_TITLE, "--assignee", owner, "--body", body]);
  };
}
