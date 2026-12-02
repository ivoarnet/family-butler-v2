import { Dispatch, SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Session, SupabaseClient, User } from "@supabase/supabase-js";
import { AuthScreen } from "./features/auth/components/AuthScreen";
import { HouseholdData, HouseholdSummary, NavigationTarget, SettingsSection, ThemeMode } from "./features/app/types";
import { ModuleNavigation } from "./features/app/components/ModuleNavigation";
import { DashboardPage } from "./pages/DashboardPage";
import { ProfilePage } from "./pages/ProfilePage";
import { ReportsPage } from "./pages/ReportsPage";
import { GroceriesPage } from "./pages/GroceriesPage";
import { TasksPage } from "./pages/TasksPage";
import { StudyPlannerPage } from "./pages/StudyPlannerPage";
import { GrocerySettingsPage } from "./pages/GrocerySettingsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { createSupabaseClient, getBuildTimeSupabaseAuthConfig } from "./lib/supabaseClient";
import { Contact, DayConfiguration, DayConfigurationCategory, EventType, FamilyMember, HouseholdEvent } from "./types/family";
import { normalizeMemberColor } from "./shared/family/memberAvatarColors";

const THEME_STORAGE_KEY = "family-butler-theme";
const ACTIVE_HOUSEHOLD_STORAGE_KEY = "family-butler-active-household-id";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const defaultHouseholdData: HouseholdData = {
  householdId: "",
  householdName: "",
  revision: 0,
  familyMembers: [],
  contacts: [],
  eventTypes: [],
  events: [],
  dayConfigurations: [],
};

const getThemeFromSystem = (): ThemeMode =>
  window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

const getInitialTheme = (): ThemeMode => {
  const persistedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (persistedTheme === "light" || persistedTheme === "dark") {
    return persistedTheme;
  }
  return getThemeFromSystem();
};

const normalizeFamilyMembers = (members: FamilyMember[]): FamilyMember[] =>
  [...members]
    .sort((a, b) => a.order - b.order)
    .map((member, index) => ({
      ...member,
      order: index,
      role: member.role?.trim() || undefined,
      isChild: member.isChild === true,
      hatchParentingAway: member.hatchParentingAway === true,
      schoolBuilding: member.schoolBuilding?.trim() ?? "",
      schoolClass: member.schoolClass?.trim() ?? "",
      schoolRoom: member.schoolRoom?.trim() ?? "",
      schoolSubjects: Array.isArray(member.schoolSubjects) ? member.schoolSubjects : [],
      avatarColor: normalizeMemberColor(member.avatarColor),
    }));

const normalizeEventTypes = (eventTypes: EventType[]): EventType[] =>
  [...eventTypes]
    .filter((eventType) => eventType && typeof eventType.name === "string" && eventType.name.trim())
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((eventType, index) => ({
      id: eventType.id,
      name: eventType.name.trim(),
      icon: eventType.icon?.trim() || undefined,
      color: eventType.color?.trim() || undefined,
      sortOrder: index,
    }));

const normalizeTime24Hour = (value: string | undefined): string | undefined => {
  if (!value) {
    return undefined;
  }
  const match = value.trim().match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  if (!match) {
    return undefined;
  }
  return `${match[1]}:${match[2]}`;
};

const normalizeEvents = (events: HouseholdEvent[]): HouseholdEvent[] =>
  events
    .filter((event) => event && typeof event.title === "string" && event.title.trim())
    .map((event) => ({
      id: event.id,
      title: event.title.trim(),
      date: event.date,
      endDate:
        event.endDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(event.endDate.trim()) && event.endDate.trim() >= event.date
          ? event.endDate.trim()
          : undefined,
      memberIds: Array.isArray(event.memberIds) ? [...new Set(event.memberIds.filter((memberId) => typeof memberId === "string" && memberId))] : [],
      allDay: event.allDay !== false,
      startTime: event.allDay ? undefined : normalizeTime24Hour(event.startTime),
      endTime: event.allDay ? undefined : normalizeTime24Hour(event.endTime),
      eventTypeId: event.eventTypeId?.trim() || undefined,
      repeatRule: event.repeatRule?.trim() || undefined,
      location: event.location?.trim() || undefined,
      notes: event.notes?.trim() || undefined,
    }));

const DAY_CONFIGURATION_CATEGORIES = new Set<DayConfigurationCategory>(["school_off", "bank_holiday", "bridge_day"]);

const normalizeDayConfigurations = (dayConfigurations: DayConfiguration[]): DayConfiguration[] =>
  dayConfigurations
    .filter((dayConfiguration) => dayConfiguration && DAY_CONFIGURATION_CATEGORIES.has(dayConfiguration.category))
    .filter(
      (dayConfiguration) =>
        /^\d{4}-\d{2}-\d{2}$/.test(dayConfiguration.startDate) &&
        /^\d{4}-\d{2}-\d{2}$/.test(dayConfiguration.endDate) &&
        dayConfiguration.endDate >= dayConfiguration.startDate
    )
    .map((dayConfiguration) => ({
      id: dayConfiguration.id,
      category: dayConfiguration.category,
      startDate: dayConfiguration.startDate,
      endDate: dayConfiguration.endDate,
      label: dayConfiguration.label?.trim() || undefined,
    }))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));

const getInitialHouseholdData = (): HouseholdData => ({ ...defaultHouseholdData });

const toHouseholdData = (payload: Partial<HouseholdData>, householdId: string): HouseholdData => {
  const fallback = getInitialHouseholdData();
  return {
    householdId,
    householdName: typeof payload.householdName === "string" && payload.householdName.trim() ? payload.householdName : fallback.householdName || "Unnamed household",
    revision: Number.isSafeInteger(payload.revision) && (payload.revision ?? 0) >= 0 ? payload.revision : 0,
    familyMembers: Array.isArray(payload.familyMembers)
      ? normalizeFamilyMembers(payload.familyMembers.filter(Boolean) as FamilyMember[])
      : fallback.familyMembers,
    contacts: Array.isArray(payload.contacts) ? (payload.contacts.filter(Boolean) as Contact[]) : fallback.contacts,
    eventTypes: Array.isArray(payload.eventTypes) ? normalizeEventTypes(payload.eventTypes.filter(Boolean) as EventType[]) : fallback.eventTypes,
    events: Array.isArray(payload.events) ? normalizeEvents(payload.events.filter(Boolean) as HouseholdEvent[]) : fallback.events,
    dayConfigurations: Array.isArray(payload.dayConfigurations)
      ? normalizeDayConfigurations(payload.dayConfigurations.filter(Boolean) as DayConfiguration[])
      : fallback.dayConfigurations,
  };
};

const parseResponseError = async (response: Response, fallback: string): Promise<string> => {
  try {
    const payload = (await response.json()) as { error?: unknown; message?: unknown };
    if (typeof payload?.error === "string" && payload.error.trim()) {
      return payload.error;
    }
    if (typeof payload?.message === "string" && payload.message.trim()) {
      return payload.message;
    }
  } catch {
    // ignore parsing errors
  }
  return fallback;
};

const createRequestHeaders = (accessToken: string, includeJsonContentType = false): HeadersInit => {
  const headers: Record<string, string> = {
    Authorization: ["Bearer", accessToken].join(" "),
    "x-supabase-auth-token": accessToken,
  };
  if (includeJsonContentType) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
};

const readHouseholds = async (accessToken: string): Promise<HouseholdSummary[]> => {
  const response = await fetch(`${API_BASE_URL}/api/households`, {
    headers: createRequestHeaders(accessToken),
  });
  if (!response.ok) {
    throw new Error(await parseResponseError(response, "Failed to load households"));
  }

  const payload = (await response.json()) as { households?: HouseholdSummary[] };
  return Array.isArray(payload.households) ? payload.households.filter(Boolean) : [];
};

const readHousehold = async (accessToken: string, householdId: string): Promise<HouseholdData> => {
  const response = await fetch(`${API_BASE_URL}/api/households/${householdId}`, {
    headers: createRequestHeaders(accessToken),
  });
  if (!response.ok) {
    throw new Error(await parseResponseError(response, "Failed to load household data"));
  }
  return toHouseholdData((await response.json()) as Partial<HouseholdData>, householdId);
};

const createHousehold = async (accessToken: string, householdName: string): Promise<HouseholdData> => {
  const response = await fetch(`${API_BASE_URL}/api/households`, {
    method: "POST",
    headers: createRequestHeaders(accessToken, true),
    body: JSON.stringify({ householdName }),
  });

  if (!response.ok) {
    throw new Error(await parseResponseError(response, "Failed to create household"));
  }

  const payload = (await response.json()) as Partial<HouseholdData>;
  if (typeof payload.householdId !== "string" || !payload.householdId) {
    throw new Error("Created household response was incomplete");
  }

  return toHouseholdData(payload, payload.householdId);
};

type CoreEntityType = "householdName" | "familyMember" | "contact" | "eventType" | "event" | "dayConfiguration";
type CoreEntityMutation = {
  entityType: CoreEntityType;
  entityId: string;
  operation: "upsert" | "delete";
  entity: Record<string, unknown> | null;
};

const createEntityMutations = (previous: HouseholdData, next: HouseholdData): CoreEntityMutation[] => {
  const mutations: CoreEntityMutation[] = [];
  if (previous.householdName !== next.householdName) {
    mutations.push({
      entityType: "householdName",
      entityId: next.householdId,
      operation: "upsert",
      entity: { householdName: next.householdName },
    });
  }

  const collections = [
    ["familyMember", "familyMembers"],
    ["contact", "contacts"],
    ["eventType", "eventTypes"],
    ["event", "events"],
    ["dayConfiguration", "dayConfigurations"],
  ] as const;
  for (const [entityType, collectionName] of collections) {
    const before = previous[collectionName] as Array<{ id: string }>;
    const after = next[collectionName] as Array<{ id: string }>;
    const beforeById = new Map(before.map((entity) => [entity.id, entity]));
    const afterById = new Map(after.map((entity) => [entity.id, entity]));
    for (const [id] of beforeById) {
      if (!afterById.has(id)) mutations.push({ entityType, entityId: id, operation: "delete", entity: null });
    }
    for (const [id, entity] of afterById) {
      if (JSON.stringify(beforeById.get(id)) !== JSON.stringify(entity)) {
        mutations.push({
          entityType,
          entityId: id,
          operation: "upsert",
          entity: entity as unknown as Record<string, unknown>,
        });
      }
    }
  }
  return mutations;
};

const applyEntityMutation = (household: HouseholdData, mutation: CoreEntityMutation, revision: number): HouseholdData => {
  if (mutation.entityType === "householdName") {
    return { ...household, householdName: String(mutation.entity?.householdName ?? household.householdName), revision };
  }

  const collectionName = {
    familyMember: "familyMembers",
    contact: "contacts",
    eventType: "eventTypes",
    event: "events",
    dayConfiguration: "dayConfigurations",
  }[mutation.entityType] as "familyMembers" | "contacts" | "eventTypes" | "events" | "dayConfigurations";
  const current = household[collectionName] as Array<{ id: string }>;
  const updated = mutation.operation === "delete"
    ? current.filter((entity) => entity.id !== mutation.entityId)
    : [
        ...current.filter((entity) => entity.id !== mutation.entityId),
        mutation.entity as unknown as { id: string },
      ];
  const next = { ...household, [collectionName]: updated, revision } as HouseholdData;
  if (mutation.operation === "delete" && mutation.entityType === "familyMember") {
    next.events = next.events.map((event) => ({
      ...event,
      memberIds: event.memberIds.filter((memberId) => memberId !== mutation.entityId),
    }));
  } else if (mutation.operation === "delete" && mutation.entityType === "eventType") {
    next.events = next.events.map((event) => (
      event.eventTypeId === mutation.entityId ? { ...event, eventTypeId: undefined } : event
    ));
  }
  return next;
};

const writeEntityMutation = async (
  accessToken: string,
  householdId: string,
  expectedRevision: number,
  mutation: CoreEntityMutation
): Promise<number> => {
  const response = await fetch(`${API_BASE_URL}/api/households/${householdId}`, {
    method: "PATCH",
    headers: createRequestHeaders(accessToken, true),
    body: JSON.stringify({ expectedRevision, ...mutation }),
  });

  if (!response.ok) {
    const error = new Error(await parseResponseError(response, "Failed to save household change"));
    if (response.status === 409) Object.assign(error, { conflict: true });
    throw error;
  }
  const payload = (await response.json()) as { revision?: unknown };
  if (!Number.isSafeInteger(payload.revision) || Number(payload.revision) <= expectedRevision) {
    throw new Error("Household change response did not include a valid revision");
  }
  return Number(payload.revision);
};

const writeEntityMutations = async (
  accessToken: string,
  householdId: string,
  expectedRevision: number,
  mutations: CoreEntityMutation[]
): Promise<number> => {
  const response = await fetch(`${API_BASE_URL}/api/households/${householdId}`, {
    method: "PATCH",
    headers: createRequestHeaders(accessToken, true),
    body: JSON.stringify({ expectedRevision, mutations }),
  });

  if (!response.ok) {
    const error = new Error(await parseResponseError(response, "Failed to save household changes"));
    if (response.status === 409) Object.assign(error, { conflict: true });
    throw error;
  }
  const payload = (await response.json()) as { revision?: unknown };
  if (!Number.isSafeInteger(payload.revision) || Number(payload.revision) <= expectedRevision) {
    throw new Error("Household change response did not include a valid revision");
  }
  return Number(payload.revision);
};

const readRuntimeAuthConfig = async (): Promise<{ supabaseUrl: string; supabasePublishableKey: string } | null> => {
  const response = await fetch(`${API_BASE_URL}/api/auth-config`);
  if (!response.ok) {
    throw new Error(await parseResponseError(response, "Failed to load auth configuration"));
  }

  const payload = (await response.json()) as {
    supabaseUrl?: unknown;
    supabasePublishableKey?: unknown;
  };
  const supabaseUrl = typeof payload.supabaseUrl === "string" ? payload.supabaseUrl.trim() : "";
  const supabasePublishableKey = typeof payload.supabasePublishableKey === "string" ? payload.supabasePublishableKey.trim() : "";

  if (!supabaseUrl || !supabasePublishableKey) {
    return null;
  }

  return { supabaseUrl, supabasePublishableKey };
};


const getUserDisplayName = (user: User): string => {
  const metadataName = user.user_metadata?.full_name;
  if (typeof metadataName === "string" && metadataName.trim()) {
    return metadataName.trim();
  }
  return user.email?.trim() || "Signed in user";
};

const getUserInitials = (label: string): string => {
  const parts = label
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return "U";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
};

const splitProfileName = (fullName: string): { firstName: string; lastName: string } => {
  const parts = fullName
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return { firstName: "", lastName: "" };
  }

  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "" };
  }

  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
};

type FailedAction = { type: "initialLoad" } | { type: "switch"; householdId: string } | { type: "create"; householdName: string } | null;

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [authClient, setAuthClient] = useState<SupabaseClient | null>(null);
  const [authSession, setAuthSession] = useState<Session | null>(null);
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authSession?.access_token ?? null;
  const [authReady, setAuthReady] = useState(false);
  const [authPending, setAuthPending] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [households, setHouseholds] = useState<HouseholdSummary[]>([]);
  const [activeHouseholdId, setActiveHouseholdId] = useState<string | null>(null);
  const [householdData, setHouseholdDataState] = useState<HouseholdData>(getInitialHouseholdData);
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isContextLoading, setIsContextLoading] = useState(false);
  const [isCreatingHousehold, setIsCreatingHousehold] = useState(false);
  const [failedAction, setFailedAction] = useState<FailedAction>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("profile");
  const [profileFirstName, setProfileFirstName] = useState("");
  const [profileLastName, setProfileLastName] = useState("");
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  const [dirtyRevision, setDirtyRevision] = useState(0);
  const persistedHouseholdsRef = useRef(new Map<string, { data: HouseholdData; revision: number }>());
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());
  const blockedHouseholdsRef = useRef(new Set<string>());
  const setHouseholdData: Dispatch<SetStateAction<HouseholdData>> = useCallback((action) => {
    setHouseholdDataState(action);
    setDirtyRevision((current) => current + 1);
  }, []);

  const childcareRequest = useCallback(async (path: string, init: RequestInit = {}): Promise<unknown> => {
    if (!authClient) throw new Error("Sign in to manage childcare.");
    const { data: { session }, error } = await authClient.auth.getSession();
    if (error || !session?.access_token) throw new Error("Your session has expired. Please sign in again.");
    const headers = new Headers(init.headers);
    for (const [name, value] of Object.entries(createRequestHeaders(session.access_token, !!init.body))) {
      headers.set(name, value);
    }
    const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    if (!response.ok) throw new Error(await parseResponseError(response, "Childcare request failed."));
    return response.status === 204 ? null : response.json();
  }, [authClient]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    const bootstrapAuth = async () => {
      try {
        let config = getBuildTimeSupabaseAuthConfig();
        if (!config) {
          config = await readRuntimeAuthConfig();
        }

        if (!config) {
          setAuthError(
            "Authentication setup required. Configure either frontend VITE auth variables at build time or Azure app settings for runtime auth configuration."
          );
          return;
        }

        const client = createSupabaseClient(config);
        if (!active) {
          return;
        }
        setAuthClient(client);

        const {
          data: { subscription },
        } = client.auth.onAuthStateChange((_event, session) => {
          if (!active) {
            return;
          }
          setAuthSession(session);
          setAuthError(null);
        });
        unsubscribe = () => subscription.unsubscribe();

        const { data, error } = await client.auth.getSession();
        if (!active) {
          return;
        }
        if (error) {
          setAuthError(error.message);
        } else {
          setAuthSession(data.session);
        }
      } catch (error) {
        if (!active) {
          return;
        }
        setAuthError(error instanceof Error ? error.message : "Could not initialize authentication.");
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    };

    void bootstrapAuth();

    return () => {
      active = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  useEffect(() => {
    if (!authSession?.user?.id || !authSession.access_token) {
      setInitialLoadComplete(false);
      return;
    }

    let cancelled = false;
    const accessToken = authSession.access_token;

    const loadInitialHouseholdContext = async () => {
      try {
        await mutationQueueRef.current;
        setIsContextLoading(true);
        const loadedHouseholds = await readHouseholds(accessToken);
        if (cancelled) {
          return;
        }

        setHouseholds(loadedHouseholds);

        if (loadedHouseholds.length === 0) {
          setActiveHouseholdId(null);
          setHouseholdDataState(getInitialHouseholdData());
          setDataError(null);
          setFailedAction(null);
          return;
        }

        const storedActiveHousehold = window.localStorage.getItem(ACTIVE_HOUSEHOLD_STORAGE_KEY);
        const preferredHouseholdId =
          storedActiveHousehold && loadedHouseholds.some((household) => household.id === storedActiveHousehold)
            ? storedActiveHousehold
            : loadedHouseholds[0].id;
        const loadedHousehold = await readHousehold(accessToken, preferredHouseholdId);
        if (cancelled) {
          return;
        }

        persistedHouseholdsRef.current.set(preferredHouseholdId, {
          data: loadedHousehold,
          revision: loadedHousehold.revision ?? 0,
        });
        blockedHouseholdsRef.current.delete(preferredHouseholdId);
        setHouseholdDataState(loadedHousehold);
        setActiveHouseholdId(preferredHouseholdId);
        window.localStorage.setItem(ACTIVE_HOUSEHOLD_STORAGE_KEY, preferredHouseholdId);
        setDataError(null);
        setFailedAction(null);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setDataError(error instanceof Error ? error.message : "Could not load households from the server.");
        setFailedAction({ type: "initialLoad" });
      } finally {
        if (!cancelled) {
          setIsContextLoading(false);
          setInitialLoadComplete(true);
        }
      }
    };

    loadInitialHouseholdContext();
    return () => {
      cancelled = true;
    };
  }, [authSession?.user?.id]);

  useEffect(() => {
    if (!initialLoadComplete || !activeHouseholdId || isContextLoading || householdData.householdId !== activeHouseholdId) {
      return;
    }
    const householdId = activeHouseholdId;
    const snapshot = householdData;
    const queued = mutationQueueRef.current.then(async () => {
      if (blockedHouseholdsRef.current.has(householdId)) return;
      const saved = persistedHouseholdsRef.current.get(householdId);
      if (!saved) return;
      const mutations = createEntityMutations(saved.data, snapshot);
      if (mutations.length === 0) return;
      const accessToken = authTokenRef.current;
      if (!accessToken) {
        setDataError("You need to sign in again.");
        return;
      }
      setIsSaving(true);
      try {
        const revision = await writeEntityMutations(accessToken, householdId, saved.revision, mutations);
        let data = saved.data;
        mutations.forEach((mutation) => {
          data = applyEntityMutation(data, mutation, revision);
        });
        persistedHouseholdsRef.current.set(householdId, { data, revision });
        setHouseholdDataState((value) =>
          value.householdId === householdId ? { ...value, revision } : value
        );
        setDataError(null);
      } catch (error) {
        if ((error as Error & { conflict?: boolean }).conflict) blockedHouseholdsRef.current.add(householdId);
        setDataError(error instanceof Error ? error.message : "Could not save household change.");
      } finally {
        setIsSaving(false);
      }
    });
    mutationQueueRef.current = queued.catch(() => undefined);
  }, [activeHouseholdId, dirtyRevision, householdData, initialLoadComplete, isContextLoading]);

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const switchActiveHousehold = async (householdId: string) => {
    if (!householdId || householdId === activeHouseholdId) {
      return;
    }

    try {
      if (!authSession?.access_token) {
        throw new Error("You need to sign in again.");
      }
      await mutationQueueRef.current;
      setIsContextLoading(true);
      const loaded = await readHousehold(authSession.access_token, householdId);
      persistedHouseholdsRef.current.set(householdId, { data: loaded, revision: loaded.revision ?? 0 });
      blockedHouseholdsRef.current.delete(householdId);
      setHouseholdDataState(loaded);
      setActiveHouseholdId(householdId);
      window.localStorage.setItem(ACTIVE_HOUSEHOLD_STORAGE_KEY, householdId);
      setDataError(null);
      setFailedAction(null);
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "Could not switch household.");
      setFailedAction({ type: "switch", householdId });
    } finally {
      setIsContextLoading(false);
    }
  };

  const createAndSelectHousehold = async (householdName: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      if (!authSession?.access_token) {
        throw new Error("You need to sign in again.");
      }
      setIsCreatingHousehold(true);
      const created = await createHousehold(authSession.access_token, householdName);
      setHouseholds((current) => [...current, { id: created.householdId, name: created.householdName }]);
      persistedHouseholdsRef.current.set(created.householdId, { data: created, revision: created.revision ?? 0 });
      setHouseholdDataState(created);
      setActiveHouseholdId(created.householdId);
      window.localStorage.setItem(ACTIVE_HOUSEHOLD_STORAGE_KEY, created.householdId);
      setDataError(null);
      setFailedAction(null);
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not create household.";
      setDataError(message);
      setFailedAction({ type: "create", householdName });
      return { ok: false, error: message };
    } finally {
      setIsCreatingHousehold(false);
    }
  };

  const updateHouseholdName = async (householdId: string, householdName: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      if (!authSession?.access_token) {
        throw new Error("You need to sign in again.");
      }
      setIsCreatingHousehold(true);
      const saveName = mutationQueueRef.current.then(async () => {
        const accessToken = authTokenRef.current;
        if (!accessToken) throw new Error("You need to sign in again.");
        let source = persistedHouseholdsRef.current.get(householdId);
        if (!source) {
          const loaded = await readHousehold(accessToken, householdId);
          source = { data: loaded, revision: loaded.revision ?? 0 };
          persistedHouseholdsRef.current.set(householdId, source);
        }
        const mutation: CoreEntityMutation = {
          entityType: "householdName",
          entityId: householdId,
          operation: "upsert",
          entity: { householdName },
        };
        const revision = await writeEntityMutation(accessToken, householdId, source.revision, mutation);
        const persisted = applyEntityMutation(source.data, mutation, revision);
        persistedHouseholdsRef.current.set(householdId, { data: persisted, revision });
        return persisted;
      });
      mutationQueueRef.current = saveName.then(() => undefined, () => undefined);
      const persisted = await saveName;
      setHouseholds((current) =>
        current.map((household) => (household.id === householdId ? { ...household, name: persisted.householdName } : household))
      );
      if (activeHouseholdId === householdId) {
        setHouseholdDataState(persisted);
      }
      setDataError(null);
      setFailedAction(null);
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not update household.";
      if ((error as Error & { conflict?: boolean }).conflict) blockedHouseholdsRef.current.add(householdId);
      setDataError(message);
      return { ok: false, error: message };
    } finally {
      setIsCreatingHousehold(false);
    }
  };

  const retryLastContextAction = () => {
    if (!failedAction) {
      return;
    }

    if (failedAction.type === "switch") {
      void switchActiveHousehold(failedAction.householdId);
      return;
    }

    if (failedAction.type === "create") {
      void createAndSelectHousehold(failedAction.householdName);
      return;
    }

    window.location.reload();
  };

  const refreshActiveHouseholdContext = async (force = false) => {
    if (!authSession?.access_token || !activeHouseholdId || (!force && blockedHouseholdsRef.current.has(activeHouseholdId))) {
      return;
    }

    try {
      await mutationQueueRef.current;
      const loaded = await readHousehold(authSession.access_token, activeHouseholdId);
      persistedHouseholdsRef.current.set(activeHouseholdId, { data: loaded, revision: loaded.revision ?? 0 });
      blockedHouseholdsRef.current.delete(activeHouseholdId);
      setHouseholdDataState(loaded);
      setDataError(null);
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "Could not refresh household data.");
    }
  };

  const navigateTo = (nextPathname: "/" | "/profile" | "/settings" | "/reports" | "/groceries" | "/groceries/settings" | "/tasks" | "/study-planner") => {
    if (window.location.pathname === nextPathname) {
      return;
    }
    window.history.pushState({}, "", nextPathname);
    setPathname(nextPathname);
  };

  const currentUser = authSession?.user ?? null;
  const currentUserLabel = useMemo(() => (currentUser ? getUserDisplayName(currentUser) : ""), [currentUser]);
  const currentUserInitials = useMemo(() => getUserInitials(currentUserLabel), [currentUserLabel]);
  const currentUserEmail = currentUser?.email?.trim() ?? "";
  const currentUserAvatarUrl =
    typeof currentUser?.user_metadata?.avatar_url === "string" && currentUser.user_metadata.avatar_url.trim()
      ? currentUser.user_metadata.avatar_url.trim()
      : null;
  const conflictAction = dataError?.startsWith("Household changed since it was loaded") ? (
    <button type="button" onClick={() => void refreshActiveHouseholdContext(true)}>Reload household to reapply changes</button>
  ) : null;

  useEffect(() => {
    if (!currentUser) {
      setProfileFirstName("");
      setProfileLastName("");
      return;
    }

    const metadataFirst =
      typeof currentUser.user_metadata?.first_name === "string" ? currentUser.user_metadata.first_name.trim() : "";
    const metadataLast =
      typeof currentUser.user_metadata?.last_name === "string" ? currentUser.user_metadata.last_name.trim() : "";
    const metadataFull =
      typeof currentUser.user_metadata?.full_name === "string" ? currentUser.user_metadata.full_name.trim() : "";
    const derived = splitProfileName(metadataFull || currentUserLabel);

    setProfileFirstName(metadataFirst || derived.firstName);
    setProfileLastName(metadataLast || derived.lastName);
  }, [currentUser, currentUserLabel]);

  const openSettingsSection = (target: NavigationTarget) => {
    if (target === "settings") {
      navigateTo("/settings");
      return;
    }
    setSettingsSection(target);
    navigateTo("/profile");
  };

  const saveProfile = async (firstName: string, lastName: string): Promise<{ ok: boolean; error?: string }> => {
    if (!authClient) {
      return { ok: false, error: "Authentication client is not configured." };
    }

    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    if (!normalizedFirstName) {
      return { ok: false, error: "First name is required." };
    }

    const fullName = [normalizedFirstName, normalizedLastName].filter(Boolean).join(" ");

    setIsProfileSaving(true);
    try {
      const { error } = await authClient.auth.updateUser({
        data: {
          first_name: normalizedFirstName,
          last_name: normalizedLastName || undefined,
          full_name: fullName,
        },
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      setProfileFirstName(normalizedFirstName);
      setProfileLastName(normalizedLastName);
      setAuthSession((currentSession) =>
        currentSession
          ? {
              ...currentSession,
              user: {
                ...currentSession.user,
                user_metadata: {
                  ...currentSession.user.user_metadata,
                  first_name: normalizedFirstName,
                  last_name: normalizedLastName || undefined,
                  full_name: fullName,
                },
              },
            }
          : currentSession
      );
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Could not save profile." };
    } finally {
      setIsProfileSaving(false);
    }
  };

  const signIn = async (email: string, password: string) => {
    if (!authClient) {
      setAuthError("Authentication client is not configured.");
      return;
    }
    setAuthPending(true);
    setAuthError(null);
    setAuthInfo(null);

    const { error } = await authClient.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
    }
    setAuthPending(false);
  };

  const register = async (email: string, password: string, fullName: string) => {
    if (!authClient) {
      setAuthError("Authentication client is not configured.");
      return;
    }
    setAuthPending(true);
    setAuthError(null);
    setAuthInfo(null);

    const { data, error } = await authClient.auth.signUp({
      email,
      password,
      options: {
        data: fullName ? { full_name: fullName } : undefined,
      },
    });

    if (error) {
      setAuthError(error.message);
      setAuthPending(false);
      return;
    }

    if (!data.session) {
      setAuthInfo("Account created. Check your email to confirm your account before signing in.");
    }

    setAuthPending(false);
  };

  const signOut = async () => {
    if (!authClient) {
      setAuthError("Authentication client is not configured.");
      return;
    }

    const { error } = await authClient.auth.signOut();
    if (error) {
      setAuthError(error.message);
    }
  };

  if (!authReady) {
    return (
      <div className="dashboard-page">
        <main className="dashboard-main">
          <section className="calendar-card">Checking authentication…</section>
        </main>
      </div>
    );
  }

  if (!authClient) {
    return (
      <div className="dashboard-page">
        <main className="dashboard-main">
          <section className="calendar-card">
            <h2>Authentication setup required</h2>
            <p>{authError ?? "Set Supabase auth environment variables to continue."}</p>
          </section>
        </main>
      </div>
    );
  }

  if (!authSession) {
    return (
      <AuthScreen isSubmitting={authPending} errorMessage={authError} infoMessage={authInfo} onLogin={signIn} onRegister={register} />
    );
  }

  if (!initialLoadComplete || (isContextLoading && !activeHouseholdId && households.length > 0)) {
    return (
      <div className="dashboard-page">
        <main className="dashboard-main">
          <section className="calendar-card">Loading household data…</section>
        </main>
      </div>
    );
  }

  if (!activeHouseholdId && pathname === "/settings") {
    return (
      <>
        {dataError ? <div role="alert">{dataError}</div> : null}
        {conflictAction}
        <div className="dashboard-page">
          <main className="dashboard-main">
            <section className="calendar-card">
              <p>Select a household in Profile before editing household settings.</p>
              <button type="button" className="primary-pill" onClick={() => openSettingsSection("households")}>
                Go to Profile Households
              </button>
            </section>
          </main>
        </div>
      </>
    );
  }

  if (!activeHouseholdId && pathname !== "/profile") {
    return (
      <>
        {dataError ? <div role="alert">{dataError}</div> : null}
        {conflictAction}
        <div className="dashboard-page">
          <main className="dashboard-main">
            <section className="calendar-card">
              <p>No household selected.</p>
              <button type="button" className="primary-pill" onClick={() => openSettingsSection("households")}>
                Go to Households
              </button>
            </section>
          </main>
        </div>
      </>
    );
  }

  const moduleNavigation = (
    <ModuleNavigation
      activeId={pathname === "/tasks" ? "tasks" : pathname === "/study-planner" ? "study-planner"
        : pathname.startsWith("/groceries") ? "shop-cook" : pathname === "/" || pathname === "/settings" ? "family-calendar" : undefined}
      onNavigate={(destination) => {
        if (destination.path) navigateTo(destination.path);
      }}
    />
  );

  return pathname === "/profile" ? (
    <>
      {dataError ? <div role="alert">{dataError}</div> : null}
      {conflictAction}
      {isSaving ? <div aria-live="polite">Saving…</div> : null}
      <ProfilePage
        moduleNavigation={activeHouseholdId ? moduleNavigation : undefined}
        households={households}
        activeHouseholdId={activeHouseholdId}
        onSwitchHousehold={(householdId) => {
          void switchActiveHousehold(householdId);
        }}
        onCreateHousehold={createAndSelectHousehold}
        onUpdateHousehold={updateHouseholdName}
        isContextLoading={isContextLoading}
        isCreatingHousehold={isCreatingHousehold}
        householdData={householdData}
        setHouseholdData={setHouseholdData}
        contextError={dataError}
        onRetryContextAction={retryLastContextAction}
        onGoHome={() => navigateTo("/")}
        initialSection={settingsSection}
        currentUserEmail={currentUserEmail}
        initialProfileFirstName={profileFirstName}
        initialProfileLastName={profileLastName}
        isProfileSaving={isProfileSaving}
        onSaveProfile={saveProfile}
        theme={theme}
        setTheme={setTheme}
      />
    </>
  ) : pathname === "/settings" ? (
    <>
      {dataError ? <div role="alert">{dataError}</div> : null}
      {conflictAction}
      {isSaving ? <div aria-live="polite">Saving…</div> : null}
      {isContextLoading ? <div aria-live="polite">Loading selected household…</div> : null}
      <SettingsPage
        moduleNavigation={moduleNavigation}
        mode="settings"
        childcareRequest={childcareRequest}
        households={households}
        activeHouseholdId={activeHouseholdId}
        onSwitchHousehold={(householdId) => {
          void switchActiveHousehold(householdId);
        }}
        onCreateHousehold={createAndSelectHousehold}
        onUpdateHousehold={updateHouseholdName}
        isContextLoading={isContextLoading}
        isCreatingHousehold={isCreatingHousehold}
        householdData={householdData}
        setHouseholdData={setHouseholdData}
        contextError={dataError}
        onRetryContextAction={retryLastContextAction}
        onGoHome={() => navigateTo("/")}
        initialSection={settingsSection}
        currentUserEmail={currentUserEmail}
        initialProfileFirstName={profileFirstName}
        initialProfileLastName={profileLastName}
        isProfileSaving={isProfileSaving}
        onSaveProfile={saveProfile}
        theme={theme}
        setTheme={setTheme}
      />
    </>
  ) : pathname === "/tasks" ? (
    <TasksPage householdId={activeHouseholdId!} householdName={householdData.householdName}
      members={householdData.familyMembers} accessToken={authSession.access_token} moduleNavigation={moduleNavigation}
      currentUserLabel={currentUserLabel} currentUserEmail={currentUserEmail}
      currentUserInitials={currentUserInitials} currentUserAvatarUrl={currentUserAvatarUrl}
      onOpenAccountSection={openSettingsSection} onSignOut={signOut} />
  ) : pathname === "/study-planner" ? (
    <StudyPlannerPage householdId={activeHouseholdId!} householdName={householdData.householdName}
      members={householdData.familyMembers} accessToken={authSession.access_token} moduleNavigation={moduleNavigation}
      currentUserLabel={currentUserLabel} currentUserEmail={currentUserEmail}
      currentUserInitials={currentUserInitials} currentUserAvatarUrl={currentUserAvatarUrl}
      onOpenAccountSection={openSettingsSection} onSignOut={signOut} />
  ) : pathname === "/groceries/settings" ? (
    <GrocerySettingsPage householdId={activeHouseholdId!} householdName={householdData.householdName}
      accessToken={authSession.access_token} onBack={() => navigateTo("/groceries")} moduleNavigation={moduleNavigation} />
  ) : pathname === "/groceries" ? (
    <GroceriesPage householdId={activeHouseholdId!} householdName={householdData.householdName}
      accessToken={authSession.access_token} onOpenSettings={() => navigateTo("/groceries/settings")} moduleNavigation={moduleNavigation}
      currentUserLabel={currentUserLabel} currentUserEmail={currentUserEmail}
      currentUserInitials={currentUserInitials} currentUserAvatarUrl={currentUserAvatarUrl}
      onOpenAccountSection={openSettingsSection} onSignOut={signOut} />
  ) : pathname === "/reports" ? (
    <>
      {dataError ? <div role="alert">{dataError}</div> : null}
      {conflictAction}
      {isSaving ? <div aria-live="polite">Saving…</div> : null}
      {isContextLoading ? <div aria-live="polite">Loading selected household…</div> : null}
      <ReportsPage householdName={householdData.householdName} onGoHome={() => navigateTo("/")} moduleNavigation={moduleNavigation} />
    </>
  ) : (
    <>
      {dataError ? <div role="alert">{dataError}</div> : null}
      {conflictAction}
      {isSaving ? <div aria-live="polite">Saving…</div> : null}
      {isContextLoading ? <div aria-live="polite">Loading selected household…</div> : null}
      <DashboardPage
        moduleNavigation={moduleNavigation}
        householdData={householdData}
        setHouseholdData={setHouseholdData}
        onOpenSettings={openSettingsSection}
        onOpenReports={() => navigateTo("/reports")}
        currentUserLabel={currentUserLabel}
        currentUserEmail={currentUserEmail}
        currentUserInitials={currentUserInitials}
        currentUserAvatarUrl={currentUserAvatarUrl}
        accessToken={authSession.access_token}
        onAgentDataChanged={() => {
          void refreshActiveHouseholdContext();
        }}
        onSignOut={signOut}
      />
    </>
  );
}
