const { assert, validateId, validateDate } = require("./validation");

const MAX_REVISION = 2147483646;
const object = (body, fields) => {
  assert(body !== null && typeof body === "object" && !Array.isArray(body), "body must be an object");
  assert(Object.keys(body).every((key) => fields.includes(key)), "unsupported field");
  assert(Buffer.byteLength(JSON.stringify(body), "utf8") <= 16000, "body is too large");
};
const text = (value, name, maximum) => {
  assert(typeof value === "string" && !/[\u0000-\u001f\u007f]/u.test(value), `${name} is invalid`);
  const result = value.trim();
  assert([...result].length >= 1 && [...result].length <= maximum, `${name} has an invalid length`);
  return result;
};

const validateMutation = (action, body) => {
  if (action === "read") {
    object(body, []);
    return {};
  }
  const fields = action === "delete" ? ["id", "revision"]
    : ["id", ...(action === "update" ? ["revision"] : []), "memberId", "title", "subject", "testDate", "objectives"];
  object(body, fields);
  const data = {};
  data.id = validateId(body.id, "id");
  if (action !== "create") {
    assert(Number.isInteger(body.revision) && body.revision >= 0 && body.revision <= MAX_REVISION,
      "revision must be a nonnegative integer");
    data.revision = body.revision;
  }
  if (action === "delete") return data;
  data.memberId = validateId(body.memberId, "memberId");
  data.title = text(body.title, "title", 160);
  data.subject = text(body.subject, "subject", 80);
  assert(Object.hasOwn(body, "testDate") && (body.testDate === null || typeof body.testDate === "string"),
    "testDate must be a date or null");
  data.testDate = body.testDate === null ? null : validateDate(body.testDate, "testDate");
  assert(Array.isArray(body.objectives) && body.objectives.length >= 1 && body.objectives.length <= 30,
    "objectives must contain 1 to 30 items");
  data.objectives = body.objectives.map((objective) => text(objective, "objective", 300));
  return data;
};

module.exports = { validateMutation };
