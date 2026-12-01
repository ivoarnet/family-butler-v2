const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { createHandler } = require("./study-planner");
const createProvider = require("./shared/db/providers/studyPlanner");
const { validateMutation } = require("./shared/studyPlanner");

const householdId = "00000000-0000-0000-0000-000000000001";
const ownerId = "00000000-0000-0000-0000-000000000002";
const testId = "00000000-0000-0000-0000-000000000003";
const memberId = "00000000-0000-0000-0000-000000000004";
const fields = {
  id: testId, memberId, title: "Fractions quiz", subject: "Math", testDate: null,
  objectives: ["Compare fractions", "Add fractions"],
};
const invoke = async (handler, method, body, household = householdId) => {
  const context = {};
  await handler(context, { method, params: { householdId }, body });
  return context.res;
};
const store = () => ({
  getStudyPlannerHousehold: async () => ({ id: householdId }),
  mutateStudyPlanner: async (_household, _owner, action) =>
    action === "read" ? { tests: [] } : { ok: true, id: testId },
});

test("Study Planner authenticates and scopes every command to the requested household", async () => {
  let accessed = false;
  const handler = createHandler({
    getStudyPlannerHousehold: async (household, owner) => {
      accessed = true;
      assert.deepEqual([household, owner], [householdId, ownerId]);
      return null;
    },
    mutateStudyPlanner: async () => { throw new Error("must not access data"); },
  }, async () => ownerId);
  assert.equal((await invoke(createHandler(store(), async () => null), "GET")).status, 401);
  assert.equal((await invoke(handler, "POST", fields)).status, 404);
  assert.equal(accessed, true);
});

test("Study Planner reads and delegates create, update and delete with normalized data", async () => {
  const calls = [];
  const db = store();
  db.mutateStudyPlanner = async (...args) => {
    calls.push(args);
    return args[2] === "read" ? { tests: [] } : { ok: true, id: testId };
  };
  const handler = createHandler(db, async () => ownerId);
  assert.deepEqual((await invoke(handler, "GET")).body, { tests: [] });
  for (const [method, body, action] of [
    ["POST", { ...fields, title: " Fractions quiz ", objectives: [" Compare fractions "] }, "create"],
    ["PUT", { ...fields, revision: 3 }, "update"],
    ["DELETE", { id: testId, revision: 4 }, "delete"],
  ]) {
    const response = await invoke(handler, method, body);
    assert.equal(response.status, action === "create" ? 201 : 200);
    assert.deepEqual(response.body, { ok: true, id: testId });
    assert.deepEqual(calls.at(-1), [householdId, ownerId, action,
      action === "delete" ? { id: testId, revision: 4 }
        : action === "update" ? { ...fields, revision: 3, title: fields.title }
          : { ...fields, title: "Fractions quiz", objectives: ["Compare fractions"] }]);
  }
  assert.deepEqual(validateMutation("create", fields), fields);
});

test("Study Planner rejects malformed or oversized test fields and revisions", async () => {
  const handler = createHandler(store(), async () => ownerId);
  const bad = [
    null, [], { ...fields, householdId }, { ...fields, title: "  " }, { ...fields, title: "x".repeat(161) },
    { ...fields, memberId: "not-a-uuid" }, { ...fields, memberId: undefined },
    { ...fields, title: "line\nbreak" }, { ...fields, subject: "" }, { ...fields, subject: "x".repeat(81) },
    { ...fields, testDate: "2026-02-30" }, { ...fields, testDate: undefined },
    { ...fields, objectives: [] }, { ...fields, objectives: [" "] },
    { ...fields, objectives: ["x".repeat(301)] }, { ...fields, objectives: Array(31).fill("objective") },
    { ...fields, objectives: ["bad\u0000objective"] }, { ...fields, unexpected: true },
  ];
  for (const body of bad) assert.equal((await invoke(handler, "POST", body)).status, 400, JSON.stringify(body));
  for (const revision of [undefined, null, "0", -1, 1.5, 2147483647]) {
    assert.equal((await invoke(handler, "PUT", { ...fields, revision })).status, 400);
    assert.equal((await invoke(handler, "DELETE", { id: testId, revision })).status, 400);
  }
  for (const method of ["PATCH", "OPTIONS"]) assert.equal((await invoke(handler, method, {})).status, 405);
});

test("Study Planner provider uses the owner-scoped household check and transactional RPC", async () => {
  const calls = [];
  const provider = createProvider(async (endpoint, options) => {
    calls.push([endpoint, options]);
    return endpoint === "households" ? [{ id: householdId }]
      : options.body.p_action === "read" ? { tests: [{
        id: testId, household_id: householdId, member_id: memberId, title: fields.title, subject: fields.subject, test_date: null,
        objectives: fields.objectives, revision: 0, created_at: "2026-11-30T00:00:00Z",
      }] } : { ok: true, id: testId };
  });
  assert.deepEqual(await provider.getStudyPlannerHousehold(householdId, ownerId), { id: householdId });
  assert.deepEqual(calls[0][1].params, {
    select: "id", id: `eq.${householdId}`, created_by_user_id: `eq.${ownerId}`, limit: 1,
  });
  assert.deepEqual(await provider.mutateStudyPlanner(householdId, ownerId, "read", {}), {
    tests: [{
      id: testId, householdId, memberId, title: fields.title, subject: fields.subject, testDate: null,
      objectives: fields.objectives, revision: 0, createdAt: "2026-11-30T00:00:00Z",
    }],
  });
  await provider.mutateStudyPlanner(householdId, ownerId, "update", fields);
  assert.deepEqual(calls.at(-1), ["rpc/mutate_household_study_test", {
    method: "POST", body: { p_household: householdId, p_user: ownerId, p_action: "update", p_data: fields },
  }]);
  for (const invalid of [null, [], { tests: null }, { error: "internal SQL details", status: 409 }]) {
    const broken = createProvider(async () => invalid);
    await assert.rejects(() => broken.mutateStudyPlanner(householdId, ownerId, "read", {}), /unavailable/);
  }
});

test("Study Planner migration keeps writes behind the owner-checked RPC", () => {
  const route = JSON.parse(readFileSync(path.join(__dirname, "study-planner/function.json"), "utf8"));
  assert.equal(route.bindings[0].route, "households/{householdId}/study-planner");
  assert.deepEqual(route.bindings[0].methods, ["get", "post", "put", "delete"]);
  const sql = readFileSync(path.join(__dirname, "../docs/sql/study-planner.sql"), "utf8");
  assert.match(sql, /household_study_tests_owner_read/);
  assert.match(sql, /prevent_assigned_study_member_delete/);
  assert.match(sql, /member_id uuid references public\.household_members/);
  assert.match(sql, /household_members[\s\S]*is_child[\s\S]*school_subjects @> jsonb_build_array/);
  assert.match(sql, /created_by_user_id = p_user/);
  assert.match(sql, /revoke all on function public\.mutate_household_study_test/);
  assert.match(sql, /grant execute on function public\.mutate_household_study_test[\s\S]*to service_role/);
});
