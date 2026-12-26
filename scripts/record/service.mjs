// The connection to Claude Managed Agents: a researcher that runs on a daily
// schedule, and a challenger that is started for each change. Neither has a
// shell, credentials or access to the repository.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { claimFlag, COMMON_GROUND, COMMON_TITLE, currentClaim, TIER_KEYS } from "./claims.mjs";
import { month, pacificDay } from "./state.mjs";

const MODEL = { id: "claude-opus-5-6", effort: "medium" };
const NAMES = { researcher: "common-ground-researcher", challenger: "common-ground-challenger", environment: "common-ground-record", deployment: "common-ground-daily" };
const SCHEDULE = { type: "cron", expression: "0 4 * * *", timezone: "America/Los_Angeles" };
const FILES_BETA = ["managed-agents-2026-04-01"];
const HOUR = 3_600_000;
const STUCK_AFTER = 3 * HOUR;
const LOOK_BACK = 7 * 24 * HOUR;
const CHALLENGE_POLLS = 120; // 10 seconds apart: 20 minutes
const PAGE_TOKENS = 25_000; // for web pages; the service does not apply it to PDFs, which only the budget limits
const VERDICT_KEYS = ["supported", "labelCorrect", "neutral", "peopleSafe", "matters", "castsDoubtOnCurrent"];

const budget = (cents) => ({ type: "limit", max_list_cost: { amount: String(cents), currency: "USD" } });
const userMessage = (text) => ({ type: "user.message", content: [{ type: "text", text }] });
const prompt = (name) => readFile(new URL(`./prompts/${name}.md`, import.meta.url), "utf8");
// Loaded now, because the publisher later switches this checkout to the record's branch.
const PROMPTS = { researcher: await prompt("researcher"), challenger: await prompt("challenger") };

function toolset(names, domains) {
  return [{
    type: "agent_toolset_20260401",
    default_config: { enabled: false },
    configs: names.map((name) => ({
      name,
      enabled: true,
      permission_policy: { type: name === "web_search" ? "always_allow" : "auto" },
      ...(name.startsWith("web_") && { allowed_domains: domains }),
      ...(name === "web_fetch" && { max_content_tokens: PAGE_TOKENS }),
    })),
  }];
}

async function byName(resource, name) {
  for await (const item of resource.list()) if (item.name === name && !item.archived_at) return item;
  return null;
}

/** The researcher's opening message: the record as it stands, with no history. */
export function startMessage(dossiers, newsQuestions, now) {
  const record = dossiers.map((dossier) => ({
    slug: dossier.slug,
    question: dossier.question,
    claims: [
      { id: COMMON_GROUND, title: COMMON_TITLE, text: dossier.commonGround, tier: null, sources: dossier.commonGroundSources ?? [], flagged: Boolean(claimFlag(dossier, COMMON_GROUND)) },
      ...Object.values(TIER_KEYS).flatMap((key) => dossier[key].map(({ id, sources, flag }) => ({ id, ...currentClaim(dossier, id), sources, flagged: Boolean(flag) }))),
    ],
    keep: [...new Set([...dossier.drivers.flatMap(({ questions }) => questions), ...(newsQuestions[dossier.slug] ?? [])])].filter((id) => !id.startsWith("watch-")),
    sources: dossier.sources,
  }));
  return `This message was prepared on ${pacificDay(now)}; today is that day or shortly after. Check the record below and write your proposal.\n\n${JSON.stringify(record, null, 1)}`;
}

/** Creates the agents, environment and schedule, or updates them in place. */
export async function setup(client, { sources, newsQuestions, dossiers, config, now = () => new Date() }) {
  const { agents, environments, deployments } = client.beta;
  const domains = sources.map(({ domain }) => domain);
  const save = async (resource, name, params) => {
    const found = await byName(resource, name);
    return found ? { ...(await resource.update(found.id, params)), existed: true } : resource.create(params);
  };
  const agent = (role, tools) => save(agents, NAMES[role], { name: NAMES[role], model: MODEL, system: PROMPTS[role], tools: toolset(tools, domains) });

  const researcher = await agent("researcher", ["web_search", "web_fetch", "write"]);
  const challenger = await agent("challenger", ["web_search", "web_fetch"]);
  const environment = await save(environments, NAMES.environment, {
    name: NAMES.environment,
    config: { type: "cloud", networking: { type: "limited", allow_mcp_servers: false, allow_package_managers: false, allowed_hosts: domains.flatMap((d) => [d, `*.${d}`]) } },
  });
  const deployment = await save(deployments, NAMES.deployment, {
    name: NAMES.deployment,
    agent: researcher.id,
    environment_id: environment.id,
    schedule: SCHEDULE,
    budget: budget(config.limits.researchCents),
    initial_events: [userMessage(startMessage(dossiers, newsQuestions, now()))],
  });
  if (!deployment.existed) await deployments.pause(deployment.id);
  return { researcher: researcher.id, challenger: challenger.id, environment: environment.id, deployment: deployment.id };
}

/** The challenger's answer, or null unless it is exactly one well-formed verdict. */
export function parseVerdict(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  if (Object.keys(value).length !== VERDICT_KEYS.length + 1 || typeof value.explanation !== "string") return null;
  return VERDICT_KEYS.every((key) => typeof value[key] === "boolean") ? value : null;
}

/** The text in a tool result. Files and images hold none we can compare. */
function blockText(block) {
  if (block.type === "text") return block.text;
  if (block.type === "document" && block.source.type === "text") return block.source.data;
  return "";
}

export function createService(client, { newsQuestions, config, now = () => new Date(), wait = () => sleep(10_000) }) {
  const { agents, environments, deployments, sessions, files } = client.beta;
  let found;

  async function resources() {
    found ??= await Promise.all([
      byName(agents, NAMES.researcher), byName(agents, NAMES.challenger), byName(environments, NAMES.environment), byName(deployments, NAMES.deployment),
    ]);
    if (found.some((item) => !item)) throw new Error('The hosted agents are not set up yet. Run "setup" first.');
    const [researcher, challenger, environment, deployment] = found;
    return { researcher, challenger, environment, deployment };
  }

  const stop = (id) => sessions.events.send(id, { events: [{ type: "user.interrupt" }] });
  const cost = (session, cap) => Number(session.usage?.list_cost?.amount ?? cap);

  /** The newest pause in a session: why it stopped, and when. */
  async function lastIdle(id) {
    for await (const event of sessions.events.list(id, { types: ["session.status_idle"], order: "desc", limit: 1 })) return event;
    return null;
  }

  /** null while the session is still working. */
  async function ending(session) {
    if (session.status === "terminated") return { status: "failed", endedAt: session.updated_at ?? session.created_at };
    const idle = session.status === "idle" ? await lastIdle(session.id) : null;
    if (!idle) return null;
    return { status: idle.stop_reason.type === "end_turn" ? "completed" : "failed", endedAt: idle.processed_at };
  }

  async function openedPages(sessionId) {
    const addresses = new Map();
    const readings = new Map();
    for await (const event of sessions.events.list(sessionId, { types: ["agent.tool_use", "agent.tool_result"], order: "asc" })) {
      if (event.type === "agent.tool_use" && event.name === "web_fetch") addresses.set(event.id, event.input.url);
      if (event.type !== "agent.tool_result" || event.is_error) continue;
      const url = addresses.get(event.tool_use_id);
      if (typeof url === "string") readings.set(url, [...(readings.get(url) ?? []), event.content ?? []]);
    }
    return readings;
  }

  async function earlierReview(agentId, title) {
    for await (const session of sessions.list({ agent_id: agentId, "created_at[gt]": new Date(now() - LOOK_BACK).toISOString() })) if (session.title === title) return session;
    return null;
  }

  return {
    /** What every session of both agents has cost this month, in cents, including failed and test ones. */
    async monthSpend() {
      const { researcher, challenger } = await resources();
      const since = new Date(now() - 32 * 24 * HOUR).toISOString();
      let cents = 0;
      for (const [agent, cap] of [[researcher, config.limits.researchCents], [challenger, config.limits.challengeCents]]) {
        for await (const session of sessions.list({ agent_id: agent.id, "created_at[gt]": since, include_archived: true })) {
          if (month(new Date(session.created_at)) === month(now())) cents += cost(session, cap);
        }
      }
      return cents;
    },

    async finishedRuns() {
      const { deployment } = await resources();
      const since = new Date(Math.max(now() - LOOK_BACK, config.startAfter ? Date.parse(config.startAfter) : 0));
      const runs = [];
      for await (const session of sessions.list({ deployment_id: deployment.id, "created_at[gt]": since.toISOString() })) {
        const costCents = cost(session, config.limits.researchCents);
        const end = await ending(session);
        if (end) runs.push({ sessionId: session.id, costCents, ...end });
        else if (now() - Date.parse(session.created_at) > STUCK_AFTER) {
          await stop(session.id);
          runs.push({ sessionId: session.id, costCents, status: "failed", endedAt: now().toISOString() });
        }
      }
      return runs;
    },

    async proposal(sessionId) {
      for await (const file of files.list({ scope_id: sessionId, betas: FILES_BETA })) {
        if (file.filename.split("/").at(-1) === "proposal.json") return (await files.download(file.id, { betas: FILES_BETA })).text();
      }
      return null;
    },

    /** What the agent was really shown, by address. Separate readings never join. */
    async pages(sessionId) {
      const pages = new Map();
      for (const [url, readings] of await openedPages(sessionId)) {
        const texts = readings.map((content) => content.map(blockText).filter(Boolean).join("\n")).filter(Boolean);
        if (texts.length) pages.set(url, texts.join("\n\u0000\n"));
      }
      return pages;
    },

    /** Block types and text lengths only, to see how pages are recorded. */
    async pageShapes(sessionId) {
      const shape = (block) => `${block.type}${block.source ? `/${block.source.type}` : ""}:${blockText(block).length}`;
      return [...(await openedPages(sessionId))].map(([url, readings]) => ({ url, readings: readings.map((content) => content.map(shape)) }));
    },

    /** Asks once per distinct input: after a crash, the review already paid for is read again. */
    async challenge(input, { fresh = false } = {}) {
      const { challenger, environment } = await resources();
      const title = `review ${createHash("sha256").update(JSON.stringify([challenger.version, input])).digest("hex").slice(0, 32)}`;
      const { id } = (!fresh && await earlierReview(challenger.id, title)) || await sessions.create({
        title,
        agent: challenger.id,
        environment_id: environment.id,
        budget: budget(config.limits.challengeCents),
        initial_events: [userMessage(`Try to disprove this change.\n\n${JSON.stringify(input, null, 1)}`)],
      });
      let session;
      let end = null;
      for (let i = 0; i < CHALLENGE_POLLS && !end; i++) {
        await wait();
        session = await sessions.retrieve(id);
        end = await ending(session);
      }
      if (!end) await stop(id);
      let verdict = null;
      if (end?.status === "completed") {
        for await (const event of sessions.events.list(id, { types: ["agent.message"], order: "desc", limit: 1 })) {
          verdict = parseVerdict(event.content.map(blockText).join(""));
          break;
        }
      }
      return { verdict, costCents: cost(session, config.limits.challengeCents) };
    },

    /** Starts one run now. It works while the schedule is paused. */
    async startRun() {
      const { deployment } = await resources();
      return (await deployments.run(deployment.id)).session_id;
    },

    async startProbe(urls) {
      const { researcher, environment } = await resources();
      const text = `This is a connection test. Open each address below once with web_fetch, then stop. Do not write a proposal.\n\n${urls.join("\n")}`;
      const { id } = await sessions.create({ agent: researcher.id, environment_id: environment.id, budget: budget(config.limits.challengeCents), initial_events: [userMessage(text)] });
      let end = null;
      for (let i = 0; i < CHALLENGE_POLLS && !end; i++) {
        await wait();
        end = await ending(await sessions.retrieve(id));
      }
      if (!end) await stop(id);
      return { sessionId: id, status: end?.status ?? "failed" };
    },

    async setPaused(paused) {
      const { deployment } = await resources();
      if ((deployment.status === "paused") === paused) return;
      await deployments[paused ? "pause" : "unpause"](deployment.id);
      deployment.status = paused ? "paused" : "active";
    },

    async syncStartMessage(dossiers) {
      const { deployment } = await resources();
      const text = startMessage(dossiers, newsQuestions, now());
      if (deployment.initial_events?.[0]?.content?.[0]?.text === text) return;
      await deployments.update(deployment.id, { initial_events: [userMessage(text)] });
    },

    async deleteOldSessions(before) {
      const { researcher, challenger } = await resources();
      for (const { id } of [researcher, challenger]) {
        const old = [];
        for await (const session of sessions.list({ agent_id: id, "created_at[lt]": before.toISOString() })) old.push(session.id);
        for (const sessionId of old) await sessions.delete(sessionId);
      }
    },
  };
}
