import assert from "node:assert/strict";
import test from "node:test";
import { createService, parseVerdict, setup, startMessage } from "../../scripts/record/service.mjs";
import * as f from "../helpers/record-fixtures.mjs";

const NOW = new Date("2026-12-26T20:00:00Z");
const options = { sources: f.sources, newsQuestions: { "test-topic": ["news-linked"] }, now: () => NOW, wait: async () => {}, config: { limits: { researchCents: 150, challengeCents: 50 }, startAfter: null } };
const VERDICT = { supported: true, labelCorrect: true, neutral: true, peopleSafe: true, matters: true, castsDoubtOnCurrent: true, explanation: "ok" };
const list = (items) => ({ async *[Symbol.asyncIterator]() { yield* items; } });
const text = (value) => [{ type: "text", text: value }];
const idle = (reason, at = "2026-12-26T12:10:00Z") => ({ type: "session.status_idle", processed_at: at, stop_reason: { type: reason } });

/** A stand-in for the Anthropic client that remembers every call. */
function fakeClient({ agents = [], environments = [], deployments = [], sessions = [], events = {}, files = [], fileText = "" } = {}) {
  const calls = [];
  const record = (name, result) => async (...args) => (calls.push([name, ...args]), typeof result === "function" ? result(...args) : result);
  const collection = (name, items, extra = {}) => ({
    list: (params) => (calls.push([`${name}.list`, params]), list(items)),
    create: record(`${name}.create`, (params) => ({ id: `${name}-${params.name ?? "new"}`, ...params })),
    update: record(`${name}.update`, (id, params) => ({ id, ...params })),
    ...extra,
  });
  const client = {
    beta: {
      agents: collection("agents", agents),
      environments: collection("environments", environments),
      deployments: collection("deployments", deployments, {
        pause: record("deployments.pause", {}), unpause: record("deployments.unpause", {}), run: record("deployments.run", { session_id: "s9" }),
      }),
      sessions: collection("sessions", sessions, {
        create: record("sessions.create", { id: "challenge" }),
        retrieve: record("sessions.retrieve", (id) => sessions.find((s) => s.id === id) ?? { id, status: "idle", created_at: NOW.toISOString(), usage: { list_cost: { amount: "20", currency: "USD" } } }),
        delete: record("sessions.delete", {}),
        events: {
          list: (id, params = {}) => {
            calls.push(["events.list", id, params]);
            const found = (events[id] ?? []).filter(({ type }) => !params.types || params.types.includes(type));
            return list(params.order === "desc" ? [...found].reverse() : found);
          },
          send: record("events.send", {}),
        },
      }),
      files: { list: (params) => (calls.push(["files.list", params]), list(files)), download: record("files.download", { text: async () => fileText }) },
    },
  };
  return { client, calls, named: (name) => calls.filter(([call]) => call === name) };
}
const existing = {
  agents: [{ id: "a1", name: "common-ground-researcher", archived_at: null }, { id: "a2", name: "common-ground-challenger", archived_at: null }],
  environments: [{ id: "e1", name: "common-ground-record", archived_at: null }],
  deployments: [{ id: "d1", name: "common-ground-daily", archived_at: null, status: "active", initial_events: [] }],
};
const session = (extra) => ({ id: "s1", status: "idle", created_at: "2026-12-26T12:00:00Z", usage: { list_cost: { amount: "87", currency: "USD" } }, ...extra });

test("setup creates two least-privilege agents and a paused daily schedule", async () => {
  const { client, named } = fakeClient();
  await setup(client, { ...options, dossiers: [f.dossier()] });
  const [researcher, challenger] = named("agents.create").map(([, params]) => params);
  const domains = f.sources.map(({ domain }) => domain);
  for (const [agent, tools] of [[researcher, ["web_search", "web_fetch", "write"]], [challenger, ["web_search", "web_fetch"]]]) {
    assert.deepEqual(agent.model, { id: "claude-opus-5-6", effort: "medium" });
    assert.equal(agent.tools.length, 1);
    const [toolset] = agent.tools;
    assert.equal(toolset.default_config.enabled, false);
    assert.deepEqual(toolset.configs.map(({ name, enabled }) => [name, enabled]), tools.map((name) => [name, true]));
    for (const config of toolset.configs) {
      assert.equal(config.permission_policy.type, config.name === "web_search" ? "always_allow" : "auto");
      if (config.name.startsWith("web_")) assert.deepEqual(config.allowed_domains, domains);
    }
    assert.ok(agent.system.length > 500 && agent.system.length < 100_000);
    assert.ok(!agent.mcp_servers && !agent.skills);
  }
  const [, environment] = named("environments.create")[0];
  assert.deepEqual(environment.config.networking, { type: "limited", allow_mcp_servers: false, allow_package_managers: false, allowed_hosts: domains.flatMap((d) => [d, `*.${d}`]) });
  const [, deployment] = named("deployments.create")[0];
  assert.deepEqual(deployment.schedule, { type: "cron", expression: "0 4 * * *", timezone: "America/Los_Angeles" });
  assert.deepEqual(deployment.budget, { type: "limit", max_list_cost: { amount: "150", currency: "USD" } });
  assert.ok(!deployment.vault_ids && !deployment.resources, "no credentials or repository access");
  assert.equal(named("deployments.pause").length, 1);
});

test("setup run again updates in place and keeps the schedule's state", async () => {
  const { client, named } = fakeClient(existing);
  await setup(client, { ...options, dossiers: [f.dossier()] });
  for (const name of ["agents.create", "environments.create", "deployments.create", "deployments.pause", "deployments.unpause"]) assert.equal(named(name).length, 0, name);
  assert.deepEqual(named("agents.update").map(([, id]) => id), ["a1", "a2"]);
  assert.equal(named("deployments.update")[0][2].agent, "a1", "a schedule keeps an old agent version until it is updated");
});

test("the starting message holds the record and no history", () => {
  const dossier = f.dossier();
  dossier.documented[0].flag = { since: "2026-12-01", reason: "r" };
  dossier.revisions[0].summary = "HISTORY";
  const message = startMessage([dossier], options.newsQuestions, NOW);
  for (const part of ["policy-status", "A district court blocked the policy in 2025.", f.CRS, f.PEW, "2026-12-26", "The policy is contested in court.", '"flagged": true', "net-effect", "news-linked"]) assert.ok(message.includes(part), part);
  assert.ok(!message.includes("HISTORY"));
});

test("only a run that ended its turn counts as completed", async () => {
  const cases = [
    [session(), [idle("end_turn")], "completed"],
    [session(), [idle("requires_action")], "failed"],
    [session(), [idle("budget_reached")], "failed"],
    [session(), [idle("refusal")], "failed"],
    [session(), [idle("requires_action", "2026-12-26T12:05:00Z"), idle("end_turn")], "completed"],
    [session({ status: "terminated" }), [], "failed"],
  ];
  for (const [item, events, status] of cases) {
    const { client } = fakeClient({ ...existing, sessions: [item], events: { s1: events } });
    const [run] = await createService(client, options).finishedRuns();
    assert.equal(run.status, status);
    assert.equal(run.costCents, 87);
    assert.ok(Date.parse(run.endedAt));
  }
});

test("a run in progress is left alone, and a stuck one is stopped", async () => {
  const running = fakeClient({ ...existing, sessions: [session({ status: "running", created_at: "2026-12-26T18:00:00Z" })] });
  assert.deepEqual(await createService(running.client, options).finishedRuns(), []);
  const stuck = fakeClient({ ...existing, sessions: [session({ status: "running", created_at: "2026-12-26T16:00:00Z" })] });
  const [run] = await createService(stuck.client, options).finishedRuns();
  assert.equal(run.status, "failed");
  assert.deepEqual(stuck.named("events.send")[0].slice(1), ["s1", { events: [{ type: "user.interrupt" }] }]);
});

test("an unknown cost counts as the full budget", async () => {
  const { client } = fakeClient({ ...existing, sessions: [session({ usage: {} })], events: { s1: [idle("end_turn")] } });
  assert.equal((await createService(client, options).finishedRuns())[0].costCents, 150);
});

test("runs from before the start date are ignored", async () => {
  const { client, named } = fakeClient(existing);
  await createService(client, { ...options, config: { ...options.config, startAfter: "2026-12-25T00:00:00Z" } }).finishedRuns();
  assert.equal(named("sessions.list")[0][1]["created_at[gt]"], "2026-12-25T00:00:00.000Z");
  assert.equal(named("sessions.list")[0][1].deployment_id, "d1");
  await createService(client, options).finishedRuns();
  assert.equal(named("sessions.list")[1][1]["created_at[gt]"], "2026-12-19T20:00:00.000Z");
});

test("reads the proposal file, or reports that there is none", async () => {
  const files = [{ id: "f0", filename: "notes.txt" }, { id: "f1", filename: "proposal.json" }];
  const { client, named } = fakeClient({ ...existing, files, fileText: "{}" });
  assert.equal(await createService(client, options).proposal("s1"), "{}");
  assert.deepEqual(named("files.list")[0][1], { scope_id: "s1", betas: ["managed-agents-2026-04-01"] });
  assert.equal(named("files.download")[0][1], "f1");
  assert.equal(await createService(fakeClient(existing).client, options).proposal("s1"), null);
});

test("pages holds only successful fetches, matched to their address", async () => {
  const use = (id, name, input) => ({ type: "agent.tool_use", id, name, input });
  const result = (tool_use_id, content, is_error = false) => ({ type: "agent.tool_result", tool_use_id, content, is_error });
  const events = { s1: [
    use("1", "web_fetch", { url: f.COURT }), result("1", [...text("intro"), { type: "document", source: { type: "text", media_type: "text/plain", data: "court text" } }]),
    use("2", "web_fetch", { url: f.AP }), result("2", text("blocked"), true),
    use("3", "web_search", { query: "x" }), result("3", text("search text")),
    use("4", "web_fetch", { url: f.COURT }), result("4", text("second copy")),
    use("5", "web_fetch", { url: f.NPR }), result("5", [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: "JVBERi0=" } }]),
    use("6", "write", { path: "x" }), result("6", text("ok")),
  ] };
  const pages = await createService(fakeClient({ ...existing, events }).client, options).pages("s1");
  assert.deepEqual([...pages.keys()], [f.COURT]);
  assert.match(pages.get(f.COURT), /intro\s+court text/);
  const { passageFound } = await import("../../scripts/record/passages.mjs");
  assert.ok(passageFound("second copy", pages.get(f.COURT)));
  assert.ok(!passageFound("court text second copy", pages.get(f.COURT)), "two readings are not one passage");
});

test("the challenger gets everything that would be published, and a budget", async () => {
  const { client, named } = fakeClient({ ...existing, events: { challenge: [{ type: "agent.message", content: text("thinking aloud") }, { type: "agent.message", content: text(JSON.stringify(VERDICT)) }, idle("end_turn")] } });
  const change = f.change();
  const input = { action: change.action, current: change.before, proposed: change.after, publicSummary: change.reason, evidence: change.evidence };
  const review = await createService(client, options).challenge(input);
  assert.deepEqual(review, { verdict: VERDICT, costCents: 20 });
  const [, params] = named("sessions.create")[0];
  assert.equal(params.agent, "a2");
  assert.equal(params.budget.max_list_cost.amount, "50");
  const message = params.initial_events[0].content[0].text;
  assert.ok(message.includes(f.PASSAGE) && message.includes(change.after.text));
  assert.ok(message.includes(change.reason));
});

test("anything but one clean verdict is no verdict", async () => {
  assert.deepEqual(parseVerdict(` ${JSON.stringify(VERDICT)}\n`), VERDICT);
  for (const bad of ["", "yes", `Sure: ${JSON.stringify(VERDICT)}`, JSON.stringify({ ...VERDICT, extra: 1 }), JSON.stringify({ ...VERDICT, supported: "true" }), JSON.stringify([VERDICT]), "null"]) assert.equal(parseVerdict(bad), null, bad);
  const paused = fakeClient({ ...existing, events: { challenge: [{ type: "agent.message", content: text(JSON.stringify(VERDICT)) }, idle("budget_reached")] } });
  assert.equal((await createService(paused.client, options).challenge({ evidence: [] })).verdict, null);
});

test("pausing is skipped when it changes nothing", async () => {
  const { client, named } = fakeClient(existing);
  const service = createService(client, options);
  await service.setPaused(false);
  assert.equal(named("deployments.unpause").length, 0);
  await service.setPaused(true);
  assert.deepEqual(named("deployments.pause")[0], ["deployments.pause", "d1"]);
});

test("the starting message is replaced only when it differs", async () => {
  const first = fakeClient(existing);
  await createService(first.client, options).syncStartMessage([f.dossier()]);
  const [, id, params] = first.named("deployments.update")[0];
  assert.equal(id, "d1");
  assert.deepEqual(Object.keys(params), ["initial_events"]);
  const same = fakeClient({ ...existing, deployments: [{ ...existing.deployments[0], initial_events: params.initial_events }] });
  await createService(same.client, options).syncStartMessage([f.dossier()]);
  assert.equal(same.named("deployments.update").length, 0);
});

test("old transcripts of both agents are deleted", async () => {
  const { client, named } = fakeClient({ ...existing, sessions: [session()] });
  await createService(client, options).deleteOldSessions(new Date("2026-09-27T00:00:00Z"));
  assert.deepEqual(named("sessions.list").map(([, p]) => [p.agent_id, p["created_at[lt]"]]), [["a1", "2026-09-27T00:00:00.000Z"], ["a2", "2026-09-27T00:00:00.000Z"]]);
  assert.equal(named("sessions.delete").length, 2);
});

test("explains what to do before setup has run", async () => {
  await assert.rejects(createService(fakeClient().client, options).finishedRuns(), /run "setup"/i);
});

test("a review that was already bought is read again, not bought again", async () => {
  const events = { challenge: [{ type: "agent.message", content: text(JSON.stringify(VERDICT)) }, idle("end_turn")] };
  const input = { action: "revise", evidence: [] };
  const first = fakeClient({ ...existing, events });
  await createService(first.client, options).challenge(input);
  const { title } = first.named("sessions.create")[0][1];
  const bought = { ...existing, events, sessions: [session({ id: "challenge", title })] };

  const again = fakeClient(bought);
  assert.deepEqual((await createService(again.client, options).challenge(input)).verdict, VERDICT);
  assert.equal(again.named("sessions.create").length, 0);
  assert.equal(again.named("sessions.list")[0][1].agent_id, "a2");

  const other = fakeClient(bought);
  await createService(other.client, options).challenge({ ...input, action: "remove" });
  assert.equal(other.named("sessions.create").length, 1, "different text needs its own review");
  const fresh = fakeClient(bought);
  await createService(fresh.client, options).challenge(input, { fresh: true });
  assert.equal(fresh.named("sessions.create").length, 1);
});

test("month spending counts every session of both agents, this Pacific month", async () => {
  const sessions = [session(), session({ id: "s2", usage: {} }), session({ id: "s3", created_at: "2026-12-01T07:30:00Z" })];
  const { client } = fakeClient({ ...existing, sessions });
  assert.equal(await createService(client, options).monthSpend(), (87 + 150) + (87 + 50), "the fake lists the same sessions for each agent");
});
