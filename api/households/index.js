const { randomUUID } = require("crypto");
const db = require("../shared/db");
const { getAuthenticatedUserId } = require("../shared/auth");

const DEFAULT_HOLIDAY_REGION = process.env.DEFAULT_HOLIDAY_REGION || "CH";
const UUID_PATTERN = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

const normalizeMember = (member) => ({
  id: member.id,
  firstName: member.firstName,
  role: member.role ?? undefined,
  isChild: member.isChild === true,
  hatchParentingAway: member.hatchParentingAway === true,
  schoolBuilding: member.schoolBuilding ?? undefined,
  schoolClass: member.schoolClass ?? undefined,
  schoolRoom: member.schoolRoom ?? undefined,
  schoolSubjects: member.schoolSubjects ?? [],
  avatarColor: member.avatarColor,
  visibleInCalendar: member.visibleInCalendar,
  order: member.sortOrder,
});

const normalizeContact = (contact) => ({
  id: contact.id,
  firstName: contact.firstName,
  lastName: contact.lastName ?? undefined,
  birthDay: contact.birthDay ?? undefined,
  birthMonth: contact.birthMonth ?? undefined,
  birthYear: contact.birthYear ?? undefined,
  email: contact.email ?? undefined,
  mobilePhone: contact.mobilePhone ?? undefined,
});

const normalizeEventType = (eventType) => ({
  id: eventType.id,
  name: eventType.name,
  icon: eventType.icon ?? undefined,
  color: eventType.color ?? undefined,
  sortOrder: eventType.sortOrder,
});

const normalizeEvent = (event) => ({
  id: event.id,
  title: event.title,
  date: event.date,
  endDate: event.endDate ?? undefined,
  memberIds: event.memberIds,
  allDay: event.allDay,
  startTime: event.startTime ?? undefined,
  endTime: event.endTime ?? undefined,
  eventTypeId: event.eventTypeId ?? undefined,
  repeatRule: event.repeatRule ?? undefined,
  location: event.location ?? undefined,
  notes: event.notes ?? undefined,
});

const normalizeDayConfiguration = (dayConfiguration) => ({
  id: dayConfiguration.id,
  category: dayConfiguration.category,
  startDate: dayConfiguration.startDate,
  endDate: dayConfiguration.endDate,
  label: dayConfiguration.label ?? undefined,
});

const normalizeHouseholdData = ({ household, members, contacts, eventTypes = [], events = [], dayConfigurations = [], revision = 0, completeness }) => ({
  householdId: household.id,
  householdName: household.name,
  revision,
  ...(completeness ? { completeness } : {}),
  familyMembers: members
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(normalizeMember),
  contacts: contacts.map(normalizeContact),
  eventTypes: eventTypes.slice().sort((a, b) => a.sortOrder - b.sortOrder).map(normalizeEventType),
  events: events.map(normalizeEvent),
  dayConfigurations: dayConfigurations
    .slice()
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate))
    .map(normalizeDayConfiguration),
});

const normalizeHouseholdSummary = (household) => ({
  id: household.id,
  name: household.name,
});

const getHouseholdOrThrow = async (householdId, userId) => {
  const household = await db.getHouseholdWithRelations(householdId, userId);
  if (!household) {
    throw new Error("household not found");
  }
  return household;
};

const parseDateOnly = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
};

const cleanOptionalText = (value) => {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const cleanOptionalInt = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number.parseInt(String(value), 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const cleanOptionalColor = (value) => {
  const cleaned = cleanOptionalText(value);
  if (!cleaned) {
    return null;
  }
  const normalized = cleaned.toLowerCase();
  return /^#([\da-f]{3}|[\da-f]{6})$/.test(normalized) ? normalized : null;
};

const normalizeTime24Hour = (value) => {
  const cleaned = cleanOptionalText(value);
  if (!cleaned) {
    return null;
  }
  const match = cleaned.match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  if (!match) {
    return null;
  }
  return `${match[1]}:${match[2]}`;
};

const isFiveMinuteStepTime = (value) => {
  const match = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) {
    return false;
  }
  return Number.parseInt(match[2], 10) % 5 === 0;
};

const parseMemberSchoolText = (value, field, maxLength) => {
  if (value == null) return null;
  if (typeof value !== "string" || [...value.trim()].length > maxLength) {
    throw new Error(`member ${field} is invalid; must be a string of ${maxLength} characters or fewer`);
  }
  return cleanOptionalText(value);
};

const parseMemberSchoolSubjects = (value) => {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 20) {
    throw new Error("member schoolSubjects is invalid; must contain at most 20 subjects");
  }
  const subjects = value.map((subject) => parseMemberSchoolText(subject, "schoolSubjects", 80));
  if (subjects.some((subject) => !subject) || new Set(subjects.map((subject) => subject.toLocaleLowerCase())).size !== subjects.length) {
    throw new Error("member schoolSubjects are invalid; values must be nonempty and unique");
  }
  return subjects;
};

const parseIncomingMembers = (members, existingMembers = []) => {
  if (!Array.isArray(members)) {
    return [];
  }

  return members
    .filter((member) => member && typeof member === "object")
    .map((member, index) => {
      const firstName = cleanOptionalText(member.firstName);
      if (!firstName) {
        throw new Error("member firstName is required");
      }

      const requestedId = typeof member.id === "string" && member.id ? member.id : null;
      const existing = existingMembers.find((candidate) => candidate.id.toLowerCase() === requestedId?.toLowerCase());
      if (member.isChild !== undefined && typeof member.isChild !== "boolean") {
        throw new Error("member isChild is invalid; must be a boolean");
      }
      if (member.hatchParentingAway !== undefined && typeof member.hatchParentingAway !== "boolean") {
        throw new Error("member hatchParentingAway is invalid; must be a boolean");
      }
      return {
        id: requestedId || randomUUID(),
        firstName,
        role: cleanOptionalText(member.role),
        isChild: member.isChild ?? (existing?.isChild === true),
        hatchParentingAway: member.hatchParentingAway ?? (existing?.hatchParentingAway === true),
        schoolBuilding: member.schoolBuilding === undefined
          ? existing?.schoolBuilding ?? null : parseMemberSchoolText(member.schoolBuilding, "schoolBuilding", 100),
        schoolClass: member.schoolClass === undefined
          ? existing?.schoolClass ?? null : parseMemberSchoolText(member.schoolClass, "schoolClass", 50),
        schoolRoom: member.schoolRoom === undefined
          ? existing?.schoolRoom ?? null : parseMemberSchoolText(member.schoolRoom, "schoolRoom", 50),
        schoolSubjects: member.schoolSubjects === undefined
          ? existing?.schoolSubjects ?? [] : parseMemberSchoolSubjects(member.schoolSubjects),
        avatarColor: cleanOptionalText(member.avatarColor) || "#3b82f6",
        visibleInCalendar: member.visibleInCalendar !== false,
        sortOrder: index,
      };
    });
};

const parseIncomingContacts = (contacts) => {
  if (!Array.isArray(contacts)) {
    return [];
  }

  return contacts
    .filter((contact) => contact && typeof contact === "object")
    .map((contact) => {
      const firstName = cleanOptionalText(contact.firstName);
      if (!firstName) {
        throw new Error("contact firstName is required");
      }

      const requestedId = typeof contact.id === "string" && contact.id ? contact.id : null;
      return {
        id: requestedId || randomUUID(),
        firstName,
        lastName: cleanOptionalText(contact.lastName),
        birthDay: cleanOptionalInt(contact.birthDay),
        birthMonth: cleanOptionalInt(contact.birthMonth),
        birthYear: cleanOptionalInt(contact.birthYear),
        email: cleanOptionalText(contact.email),
        mobilePhone: cleanOptionalText(contact.mobilePhone),
      };
    });
};

const parseIncomingEventTypes = (eventTypes) => {
  if (!Array.isArray(eventTypes)) {
    return [];
  }

  return eventTypes
    .filter((eventType) => eventType && typeof eventType === "object")
    .map((eventType, index) => {
      const name = cleanOptionalText(eventType.name);
      if (!name) {
        throw new Error("event type name is required");
      }

      const requestedId = typeof eventType.id === "string" && eventType.id ? eventType.id : null;
      return {
        id: requestedId || randomUUID(),
        name,
        icon: cleanOptionalText(eventType.icon),
        color: cleanOptionalColor(eventType.color),
        sortOrder: index,
      };
    });
};

const parseIncomingEvents = (events, existingEvents = []) => {
  if (!Array.isArray(events)) {
    return [];
  }

  const existingIds = new Map(existingEvents.map((event) => [event.id.toLowerCase(), event.id]));

  return events
    .filter((event) => event && typeof event === "object")
    .map((event) => {
      const title = cleanOptionalText(event.title);
      if (!title) {
        throw new Error("event title is required");
      }

      const date = cleanOptionalText(event.date);
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error("event date is required");
      }

      const endDate = cleanOptionalText(event.endDate);
      if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        throw new Error("event endDate is invalid; use YYYY-MM-DD");
      }
      if (endDate && endDate < date) {
        throw new Error("event endDate must be on or after the event date");
      }

      const allDay = event.allDay !== false;
      const startTime = normalizeTime24Hour(event.startTime);
      const endTime = normalizeTime24Hour(event.endTime);
      if (!allDay && ((event.startTime && !startTime) || (event.endTime && !endTime))) {
        throw new Error("event startTime and endTime must use 24-hour HH:MM format");
      }
      if (!allDay && (!endDate || endDate === date) && (!startTime || !endTime)) {
        throw new Error("event startTime and endTime are required in 24-hour HH:MM format for non all-day events");
      }
      if (!allDay && startTime && endTime && (!isFiveMinuteStepTime(startTime) || !isFiveMinuteStepTime(endTime))) {
        throw new Error("event startTime and endTime must use 5-minute steps");
      }
      if (!allDay && startTime && endTime && (!endDate || endDate === date) && startTime >= endTime) {
        throw new Error("event time range is invalid");
      }

      const requestedId = typeof event.id === "string" && event.id ? existingIds.get(event.id.toLowerCase()) : null;
      if (!Array.isArray(event.memberIds) || event.memberIds.length === 0
        || event.memberIds.some((memberId) => typeof memberId !== "string" || !UUID_PATTERN.test(memberId))) {
        throw new Error("event memberIds are invalid; provide one or more member IDs");
      }
      const memberIds = event.memberIds;
      if (new Set(memberIds).size !== memberIds.length) {
        throw new Error("event memberIds are invalid; IDs must be unique");
      }

      return {
        id: requestedId || randomUUID(),
        title,
        date,
        endDate: endDate || null,
        memberIds,
        allDay,
        startTime: allDay ? null : startTime,
        endTime: allDay ? null : endTime,
        eventTypeId: cleanOptionalText(event.eventTypeId),
        repeatRule: cleanOptionalText(event.repeatRule),
        location: cleanOptionalText(event.location),
        notes: cleanOptionalText(event.notes),
      };
    });
};

const DAY_CONFIGURATION_CATEGORIES = new Set(["school_off", "bank_holiday", "bridge_day"]);

const parseIncomingDayConfigurations = (dayConfigurations) => {
  if (!Array.isArray(dayConfigurations)) {
    return [];
  }

  return dayConfigurations
    .filter((dayConfiguration) => dayConfiguration && typeof dayConfiguration === "object")
    .map((dayConfiguration) => {
      const category = cleanOptionalText(dayConfiguration.category);
      if (!category || !DAY_CONFIGURATION_CATEGORIES.has(category)) {
        throw new Error("day configuration category is invalid");
      }

      const startDate = cleanOptionalText(dayConfiguration.startDate);
      if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        throw new Error("day configuration startDate is required");
      }

      const endDate = cleanOptionalText(dayConfiguration.endDate);
      if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        throw new Error("day configuration endDate is required");
      }

      if (endDate < startDate) {
        throw new Error("day configuration endDate must be on or after startDate");
      }

      const requestedId = typeof dayConfiguration.id === "string" && dayConfiguration.id ? dayConfiguration.id : null;
      return {
        id: requestedId || randomUUID(),
        category,
        startDate,
        endDate,
        label: cleanOptionalText(dayConfiguration.label),
      };
    });
};

const assertMemberIdsAuthorized = async (householdId, existingMemberIds, requestedMembers) => {
  const idsToValidate = [...new Set(requestedMembers.map((member) => member.id).filter((memberId) => !existingMemberIds.has(memberId)))];
  const ownershipChecks = await Promise.all(idsToValidate.map((memberId) => db.getMemberHouseholdId(memberId)));

  ownershipChecks.forEach((ownerHouseholdId, index) => {
    if (ownerHouseholdId && ownerHouseholdId !== householdId) {
      throw new Error(`member id is not authorized for this household: ${idsToValidate[index]}`);
    }
  });
};

const assertContactIdsAuthorized = async (householdId, existingContactIds, requestedContacts) => {
  const idsToValidate = [...new Set(requestedContacts.map((contact) => contact.id).filter((contactId) => !existingContactIds.has(contactId)))];
  const ownershipChecks = await Promise.all(idsToValidate.map((contactId) => db.getContactHouseholdId(contactId)));

  ownershipChecks.forEach((ownerHouseholdId, index) => {
    if (ownerHouseholdId && ownerHouseholdId !== householdId) {
      throw new Error(`contact id is not authorized for this household: ${idsToValidate[index]}`);
    }
  });
};

const assertEventTypeIdsAuthorized = async (householdId, existingEventTypeIds, requestedEventTypes) => {
  const idsToValidate = [...new Set(requestedEventTypes.map((eventType) => eventType.id).filter((eventTypeId) => !existingEventTypeIds.has(eventTypeId)))];
  const ownershipChecks = await Promise.all(idsToValidate.map((eventTypeId) => db.getEventTypeHouseholdId(eventTypeId)));

  ownershipChecks.forEach((ownerHouseholdId, index) => {
    if (ownerHouseholdId && ownerHouseholdId !== householdId) {
      throw new Error(`event type id is not authorized for this household: ${idsToValidate[index]}`);
    }
  });
};

const assertDayConfigurationIdsAuthorized = async (householdId, existingDayConfigurationIds, requestedDayConfigurations) => {
  const idsToValidate = [
    ...new Set(
      requestedDayConfigurations
        .map((dayConfiguration) => dayConfiguration.id)
        .filter((dayConfigurationId) => !existingDayConfigurationIds.has(dayConfigurationId))
    ),
  ];
  const ownershipChecks = await Promise.all(idsToValidate.map((dayConfigurationId) => db.getDayConfigurationHouseholdId(dayConfigurationId)));

  ownershipChecks.forEach((ownerHouseholdId, index) => {
    if (ownerHouseholdId && ownerHouseholdId !== householdId) {
      throw new Error(`day configuration id is not authorized for this household: ${idsToValidate[index]}`);
    }
  });
};

const parseEntityMutation = async (householdId, existingHousehold, body) => {
  const entityType = body?.entityType;
  const operation = body?.operation;
  const entityId = body?.entityId;
  if (!["householdName", "familyMember", "contact", "eventType", "event", "dayConfiguration"].includes(entityType)) {
    throw new Error("entity type is invalid");
  }
  if (!["upsert", "delete"].includes(operation)) {
    throw new Error("entity operation is invalid");
  }
  if (typeof entityId !== "string" || !UUID_PATTERN.test(entityId)) {
    throw new Error("entity id is invalid");
  }
  if (entityType === "householdName") {
    if (operation !== "upsert" || entityId !== householdId) {
      throw new Error("household name mutation is invalid");
    }
    const householdName = cleanOptionalText(body.entity?.householdName);
    if (!householdName) {
      throw new Error("household name is required");
    }
    return { entityType, operation, entityId, entity: { householdName } };
  }
  if (operation === "delete") {
    return { entityType, operation, entityId, entity: null };
  }
  if (!body.entity || typeof body.entity !== "object" || Array.isArray(body.entity) || body.entity.id !== entityId) {
    throw new Error("entity payload is invalid");
  }

  let entity;
  if (entityType === "familyMember") {
    entity = parseIncomingMembers([body.entity], existingHousehold.members)[0];
    if (body.entity.order !== undefined) {
      const order = Number(body.entity.order);
      if (!Number.isInteger(order) || order < 0 || order > 1000000) throw new Error("member order is invalid");
      entity.sortOrder = order;
    }
    entity.order = entity.sortOrder;
    delete entity.sortOrder;
    await assertMemberIdsAuthorized(householdId, new Set(existingHousehold.members.map((member) => member.id)), [entity]);
  } else if (entityType === "contact") {
    entity = parseIncomingContacts([body.entity])[0];
    await assertContactIdsAuthorized(householdId, new Set(existingHousehold.contacts.map((contact) => contact.id)), [entity]);
  } else if (entityType === "eventType") {
    entity = parseIncomingEventTypes([body.entity])[0];
    if (body.entity.sortOrder !== undefined) {
      const sortOrder = Number(body.entity.sortOrder);
      if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 1000000) throw new Error("event type sortOrder is invalid");
      entity.sortOrder = sortOrder;
    }
    await assertEventTypeIdsAuthorized(
      householdId,
      new Set((existingHousehold.eventTypes ?? []).map((eventType) => eventType.id)),
      [entity]
    );
  } else if (entityType === "event") {
    entity = parseIncomingEvents([body.entity], existingHousehold.events)[0];
    entity.id = entityId;
    const eventOwner = await db.getEventHouseholdId(entityId);
    if (eventOwner && eventOwner !== householdId) {
      throw new Error(`event id is not authorized for this household: ${entityId}`);
    }
    const memberIds = new Set(existingHousehold.members.map((member) => member.id));
    entity.memberIds.forEach((memberId) => {
      if (!memberIds.has(memberId)) throw new Error(`event member id is not authorized for this household: ${memberId}`);
    });
    if (entity.eventTypeId && !(existingHousehold.eventTypes ?? []).some((eventType) => eventType.id === entity.eventTypeId)) {
      throw new Error(`event type id is not part of this household: ${entity.eventTypeId}`);
    }
  } else {
    entity = parseIncomingDayConfigurations([body.entity])[0];
    await assertDayConfigurationIdsAuthorized(
      householdId,
      new Set((existingHousehold.dayConfigurations ?? []).map((item) => item.id)),
      [entity]
    );
  }

  entity.id = entityId;
  return { entityType, operation, entityId, entity };
};

const parseEntityMutationBatch = async (householdId, existingHousehold, mutations) => {
  if (!Array.isArray(mutations) || mutations.length === 0 || mutations.length > 100) {
    throw new Error("entity mutation batch is invalid");
  }

  const entityCollections = {
    familyMember: "members",
    contact: "contacts",
    eventType: "eventTypes",
    event: "events",
    dayConfiguration: "dayConfigurations",
  };
  const validationHousehold = { ...existingHousehold };
  Object.entries(entityCollections).forEach(([entityType, collectionName]) => {
    const entities = new Map((existingHousehold[collectionName] ?? []).map((entity) => [entity.id, entity]));
    mutations.forEach((mutation) => {
      if (mutation?.entityType !== entityType || typeof mutation.entityId !== "string") return;
      if (mutation.operation === "delete") {
        entities.delete(mutation.entityId);
      } else if (mutation.operation === "upsert" && mutation.entity && typeof mutation.entity === "object") {
        entities.set(mutation.entityId, {
          ...entities.get(mutation.entityId),
          ...mutation.entity,
          id: mutation.entityId,
        });
      }
    });
    validationHousehold[collectionName] = [...entities.values()];
  });

  const commands = [];
  const identities = new Set();
  for (const mutation of mutations) {
    const command = await parseEntityMutation(householdId, validationHousehold, mutation);
    const identity = `${command.entityType}:${command.entityId.toLowerCase()}`;
    if (identities.has(identity)) {
      throw new Error("entity mutation batch is invalid; entity IDs must be unique");
    }
    identities.add(identity);
    commands.push(command);
  }
  return commands;
};

module.exports = async function households(context, req) {
  const httpRequest = req ?? context.req;
  const householdId = httpRequest?.params?.householdId ?? context.bindingData?.householdId;

  try {
    if (!httpRequest) {
      throw new Error("request context is missing");
    }

    const authenticatedUserId = await getAuthenticatedUserId(httpRequest.headers);
    if (!authenticatedUserId) {
      context.res = {
        status: 401,
        body: { error: "authentication required" },
      };
      return;
    }

    const method = typeof httpRequest.method === "string" ? httpRequest.method.toUpperCase() : "";

    if (method === "GET") {
      if (!householdId) {
        const households = await db.listHouseholds(authenticatedUserId);
        context.res = {
          status: 200,
          body: {
            households: households.map(normalizeHouseholdSummary),
          },
        };
        return;
      }

      const query = httpRequest.query ?? {};
      const requestedStartDate = query.startDate;
      const requestedEndDate = query.endDate;
      let eventWindow;
      if (requestedStartDate !== undefined || requestedEndDate !== undefined) {
        const startDate = parseDateOnly(requestedStartDate);
        const endDate = parseDateOnly(requestedEndDate);
        if (!startDate || !endDate || startDate > endDate) {
          throw new Error("calendar startDate and endDate are invalid");
        }
        eventWindow = { startDate, endDate };
      }
      const household = await db.getHouseholdWithRelations(householdId, authenticatedUserId, eventWindow);
      if (!household) throw new Error("household not found");

      context.res = {
        status: 200,
        body: normalizeHouseholdData(household),
      };
      return;
    }

    if (method === "POST") {
      if (householdId) {
        context.res = {
          status: 400,
          body: { error: "householdId must not be provided when creating a household" },
        };
        return;
      }

      const householdName = cleanOptionalText(httpRequest.body?.householdName);
      if (!householdName) {
        context.res = {
          status: 400,
          body: { error: "household name is required" },
        };
        return;
      }

      const existingHouseholds = await db.listHouseholds(authenticatedUserId);
      const duplicate = existingHouseholds.some((household) => household.name.trim().toLowerCase() === householdName.toLowerCase());
      if (duplicate) {
        context.res = {
          status: 409,
          body: { error: "A household with this name already exists." },
        };
        return;
      }

      const createdHousehold = await db.createHousehold(householdName, DEFAULT_HOLIDAY_REGION, authenticatedUserId);
      const created = await getHouseholdOrThrow(createdHousehold.id, authenticatedUserId);

      context.res = {
        status: 201,
        body: normalizeHouseholdData(created),
      };
      return;
    }

    if (method === "PATCH") {
      if (!householdId) {
        context.res = {
          status: 400,
          body: { error: "householdId is required" },
        };
        return;
      }
      const mutationTypes = new Set((Array.isArray(httpRequest.body?.mutations)
        ? httpRequest.body.mutations
        : [httpRequest.body])
        .map((mutation) => mutation?.entityType));
      const existingHousehold = await db.getHouseholdWithRelations(
        householdId,
        authenticatedUserId,
        {
          mutationContext: true,
          includeMembers: mutationTypes.has("familyMember") || mutationTypes.has("event"),
          includeEventTypes: mutationTypes.has("eventType") || mutationTypes.has("event"),
        }
      );
      if (!existingHousehold) throw new Error("household not found");
      const expectedRevision = httpRequest.body?.expectedRevision;
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
        context.res = { status: 400, body: { error: "expectedRevision is required" } };
        return;
      }
      let revision;
      if (Array.isArray(httpRequest.body?.mutations)) {
        revision = await db.mutateHouseholdEntities(
          householdId,
          expectedRevision,
          await parseEntityMutationBatch(householdId, existingHousehold, httpRequest.body.mutations)
        );
      } else {
        const command = await parseEntityMutation(householdId, existingHousehold, httpRequest.body);
        revision = await db.mutateHouseholdEntity(
          householdId,
          expectedRevision,
          command.entityType,
          command.operation,
          command.entityId,
          command.entity
        );
      }
      context.res = {
        status: 200,
        body: { revision },
      };
      return;
    }

    context.res = {
      status: 405,
      body: { error: "method not allowed" },
    };
  } catch (error) {
    context.log.error("households handler failed", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    const assignedStudyTests = message.includes("household member has assigned study tests");
    const status = assignedStudyTests || error?.status === 409 || message.includes("stale household revision")
      ? 409
      : message.includes("required")
      || message.includes("invalid")
      || message.includes("must be on or after")
      ? 400
      : message.includes("already exists") || message.includes("participates in a childcare arrangement")
      ? 409
      : message.includes("not authorized")
      ? 403
      : message.includes("not found")
      ? 404
      : 500;
    context.res = {
      status,
      body: assignedStudyTests
        ? { error: "Reassign or delete this member's study tests before deleting the member.", conflict: true }
        : status === 409 ? { error: "Household changed since it was loaded. Refresh and reapply your edit.", conflict: true }
          : { error: message },
    };
  }
};
