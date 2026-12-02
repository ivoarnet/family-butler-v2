const mapTest = (row) => ({
  id: row.id,
  householdId: row.household_id,
  memberId: row.member_id ?? null,
  title: row.title,
  subject: row.subject,
  testDate: row.test_date,
  objectives: row.objectives,
  revision: row.revision,
  createdAt: row.created_at,
});

module.exports = function createStudyPlannerProvider(request) {
  const command = async (householdId, userId, action, data) => {
    const result = await request("rpc/mutate_household_study_test", {
      method: "POST",
      body: { p_household: householdId, p_user: userId, p_action: action, p_data: data },
    });
    if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("unavailable");
    if (result.error) {
      throw Object.assign(new Error("unavailable"), {
        status: [400, 404, 409].includes(result.status) ? result.status : 500,
      });
    }
    return result;
  };
  return {
    async getStudyPlannerHousehold(householdId, userId) {
      const rows = await request("households", {
        params: { select: "id", id: `eq.${householdId}`, created_by_user_id: `eq.${userId}`, limit: 1 },
      });
      if (!Array.isArray(rows)) throw new Error("unavailable");
      return rows[0] ?? null;
    },
    async mutateStudyPlanner(householdId, userId, action, data) {
      const result = await command(householdId, userId, action, data);
      if (action === "read") {
        if (!Array.isArray(result.tests)) throw new Error("unavailable");
        return { tests: result.tests.map(mapTest) };
      }
      if (result.ok !== true || typeof result.id !== "string") throw new Error("unavailable");
      return { ok: true, id: result.id };
    },
  };
};
