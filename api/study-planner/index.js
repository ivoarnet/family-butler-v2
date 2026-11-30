const db = require("../shared/db");
const { getAuthenticatedUserId } = require("../shared/auth");
const { validateId } = require("../shared/validation");
const { validateMutation } = require("../shared/studyPlanner");

const createHandler = (store, authenticate) => async (context, req) => {
  try {
    const request = req ?? context.req;
    const userId = await authenticate(request?.headers);
    if (!userId) {
      context.res = { status: 401, body: { error: "authentication required" } };
      return;
    }
    const householdId = validateId(request?.params?.householdId ?? context.bindingData?.householdId, "householdId");
    if (!await store.getStudyPlannerHousehold(householdId, userId)) {
      context.res = { status: 404, body: { error: "household not found" } };
      return;
    }
    const method = request?.method?.toUpperCase();
    const action = { GET: "read", POST: "create", PUT: "update", DELETE: "delete" }[method];
    if (!action) {
      context.res = { status: 405, body: { error: "method not supported" } };
      return;
    }
    const result = await store.mutateStudyPlanner(householdId, userId, action,
      validateMutation(action, action === "read" ? {} : request?.body));
    context.res = { status: action === "create" ? 201 : 200, body: result };
  } catch (error) {
    const status = [400, 404, 409].includes(error.status) ? error.status : 500;
    context.res = {
      status,
      body: { error: status === 400 ? "invalid study planner request"
        : status === 404 ? "not found" : status === 409 ? "conflict; refresh and retry" : "unavailable" },
    };
  }
};

module.exports = createHandler(db, getAuthenticatedUserId);
module.exports.createHandler = createHandler;
