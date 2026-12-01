# Data Model Plan

## Groceries

Shop & Cook owns household-scoped grocery lists and items, separate from calendar events and shared household data. Apply `docs/sql/groceries.sql` before deploying this feature.

- A list has a stable local UUID, household ID, display name, optional Bring! list mapping, and synchronization state.
- An item has a stable local UUID and list ID, a name (the Bring! item identity), optional specification such as quantity, and a checked state.
- Optional provider-derived icon identifiers and validated image references are cached on items during synchronization. They are not browser-writable mutation fields. Renaming an item or unlinking/replacing its Bring account clears stale references; metadata outages preserve cached references.
- Pending changes, previous remote names for renames, and deletion markers survive process restarts. Deleted items are excluded from normal UI reads rather than immediately losing their synchronization history. Confirmed history expires after a ten-minute grace period and is cleaned at the next sync; unconfirmed changes do not expire.
- Module-owned synchronization state protects against overlapping work and concurrent edits. Repeated pulls merge by remote identity, not a fresh UUID for every poll.

The initial bounded implementation supports up to 50 lists per household, 200 active items per list, and 2,000 retained rows per list including synchronization history. Names are limited to 160 characters; specifications to 500. Names are unique within a list ignoring surrounding whitespace and case. A synchronization lease temporarily rejects overlapping mutations with a retryable conflict rather than overwriting concurrent state.

The authenticated Azure Functions API checks the existing household owner before accessing the provider; secrets remain server-side. Grocery data is not added to `HouseholdData`, calendar replacement writes, or agent chat actions. See [integration boundaries and conflict policy](modules/ARCHITECTURE.md#shop--cook-implementation).

Apply `docs/sql/bring-connections.sql` after the grocery schema for household Bring! connection settings. It stores encrypted credentials or an explicit disconnected override, with no browser read/write access. Encryption uses a server-managed key and household-bound authenticated data; APIs expose status only. Account replacement/disconnect atomically unlinks existing remote list mappings while preserving local content, so old mappings are never silently applied to a replacement account. An explicit disconnected row suppresses the legacy environment-account fallback. No credentials are stored in list/item rows or returned through household data reads.

## Tasks

Tasks uses `public.household_tasks`, not the legacy global `public.tasks` table. Apply `docs/sql/tasks.sql` after the core household schema/access policy and before deploying the Tasks API/UI.

- Each occurrence has a UUID, `householdId`, required same-household `memberId`, title (1–160 characters), integer `coins` (0–1,000,000), status (`todo`, `in_progress`, `done`), and persisted `sortOrder`. A household can retain up to 10,000 occurrences.
- `dueDate` is an optional inclusive date-only value for single tasks and required for daily/weekly tasks. `repeatRule` is `none`, `daily`, or `weekly`; it is deliberately not a calendar-event RRULE.
- A recurring series has a stable `seriesId`; occurrences remain independently editable and completed cards are retained. Completing an occurrence first generates one next dated occurrence in To do. Reopening/re-completing never generates another successor. Repeat rules cannot change after an occurrence's first completion, including after reopening a single task; edit the next open occurrence instead. Editing one occurrence does not rewrite existing successors, and deleting an occurrence does not delete a series.
- `completedAt` records completion; `revision` supports compare-and-swap edits/moves/deletes. Recurrence-generation state is persisted transactionally with completion, so retries cannot duplicate the next occurrence. Each daily series may earn coins once per UTC day and each weekly series once per UTC week. Reopening and re-completing an already-awarded occurrence is allowed but does not award coins again.
- `public.household_coin_earnings` is an immutable, source-neutral household ledger. `sourceType`/`sourceId` identify each earning source; task earnings also store the task series, credited member ID, coin amount, and earned timestamp, but not duplicate task/member display details. Leaderboards resolve the current member name and avatar from household membership, falling back to “Former member” if that member was removed. An occurrence is recorded once, and recurring series cannot earn twice in the same UTC day/week. The task read returns the top three earners for the current UTC week and month, ordered by coins then member ID.
- Composite member references enforce household isolation and prevent deleting/transferring a referenced member without first reassigning or deleting its tasks. Household deletion cascades task records.

Moves, recurrence creation, and coin recording are atomic database commands serialized per household. Reads support member, open/status, and paired inclusive due-date range filters (up to 367 inclusive days); indexes support future Calendar queries. Undated tasks are excluded when a date range is requested. RLS permits owner-scoped task reads, while writes and ledger access go exclusively through the server-only transactional command. Spendable coin balances, event/outbox infrastructure, and Calendar events are not stored or modified by this module.

See [Tasks API and boundaries](modules/ARCHITECTURE.md#tasks-implementation) and [Supabase setup](SUPABASE.md#tasks).

## Study Planner

Study Planner uses `public.household_study_tests` and `/api/households/{householdId}/study-planner`. Apply `docs/sql/household-member-details.sql` and `docs/sql/core-entity-mutations.sql` before `docs/sql/study-planner.sql`.

- A study test belongs to one household and one child member and contains a title (1–160 characters), subject (1–80 characters), an optional date-only `testDate`, and 1–30 learning objectives (each 1–300 characters). The test date may remain `null` until it is announced. Subject options come from that child's school configuration.
- Objectives are kept in entered order. A revision number protects edits/deletes from stale clients. Households are limited to 500 tests; the command payload is bounded to 16 KB.
- **Prepare slips** prints one sheet for the selected current household member marked `isChild`; the sheet identifies the child and repeats the test title, subject, test date (or “To be announced”), and every objective. Child classification comes from Settings → Members and is not inferred from role or school details. Legacy tests without an assigned member continue to print for all current children until edited.
- The authenticated Azure Function verifies household ownership before using a service-role-only transaction. RLS allows owner reads; direct browser writes are revoked. Deleting a household cascades its study tests.
- Study tests are separate from calendar events and do not create reminders. Agent actions, student logins, completion tracking, and test-result storage are not implemented.

See [Supabase setup](SUPABASE.md#study-planner).

## Recorded decisions

- Database: Supabase PostgreSQL
- API data access: provider abstraction in `/api/shared/db` (current provider: Supabase)
- Tenancy: multi-tenant; every household-owned table is scoped by `householdId`
- Household-owned models: `HouseholdMember`, `Contact`, `EventCategory`, `Event`, `DayConfiguration`, `ChildcareProvider`, `ChildcareArrangement`, `ChildcareOverride`, `ParentingTimeParty`, `ParentingTimePlan`, `ParentingTimeChange`, `Task`
- Event recurrence format: RFC 5545 `RRULE` strings; childcare uses explicit weekly weekdays (see below).
- Calendar annotations (public holidays, bridge days, school holidays, custom days): unified `DayConfiguration` model
- Terminology: use `HouseholdMember` (not `FamilyMember`)

## Mermaid ERD

```mermaid
erDiagram
    HOUSEHOLD ||--o{ HOUSEHOLD_MEMBER : has
    HOUSEHOLD ||--o{ CONTACT : has
    HOUSEHOLD ||--o{ EVENT_CATEGORY : has
    HOUSEHOLD ||--o{ EVENT : has
    HOUSEHOLD ||--o{ DAY_CONFIGURATION : configures
    HOUSEHOLD ||--o{ PARENTING_TIME_PARTY : defines
    HOUSEHOLD ||--o| PARENTING_TIME_PLAN : configures
    PARENTING_TIME_PLAN ||--o{ PARENTING_TIME_CHANGE : changes
    PARENTING_TIME_PARTY ||--o{ PARENTING_TIME_CHANGE : responsible
    HOUSEHOLD_MEMBER ||--o{ EVENT : "shown under"
    CONTACT o|--o{ EVENT : "optionally linked"
    EVENT_CATEGORY ||--o{ EVENT : categorizes
    DAY_CONFIGURATION o|--o{ DAY_CONFIGURATION : "may be derived from"
    PARENTING_TIME_PARTY }o--o{ PARENTING_TIME_PLAN : "recurring rules (JSON)"
```

## Notes

- For concrete SQL table definitions currently used by the app (`households`, `household_members`, `contacts`, `household_tasks`), see `/home/runner/work/family-butler-v2/family-butler-v2/docs/SUPABASE.md`.
- Event type and event entities are now persisted via `event_types` and `events` tables (household-scoped with `ON DELETE CASCADE` on household deletion).
- Day configurations are persisted in the `day_configurations` table and are available through the household API and agent tools.
- Service-layer validation must enforce same-household consistency for cross-table references.

## Household members — child classification and school details

Settings → Members records whether a household member **is a child**, independently of the optional free-text role/relationship. `isChild` defaults to false; no role, name, or school value is used to infer it. Optional `schoolBuilding` (up to 100 characters, for example, `Sagenhof`) and `schoolClass` (up to 50 characters, for example, `5f`) are member metadata, not separate schools, enrollment workflows, or a child-specific parenting plan. These fields are persisted through the household API and remain available after refresh. Omitting them in an older client's update preserves existing values; blank school fields explicitly clear them.

Child members can opt into **Hatch background when parenting is not with a household member** (`hatchParentingAway`, default false). A parenting party's optional `memberId` link identifies responsibility within the household; no separate calendar party selector or acting-user identity inference is needed. School details and the hatch preference are retained when child classification is switched off, but only child members with the hatch preference enabled are shaded.

Apply `docs/sql/household-member-details.sql` before deploying this version. On its first run, previously explicit Parenting calendar child-column selections are copied to member classification, and the hatch preference is enabled for those members only if the old display preference was enabled; subsequent runs do not overwrite user changes. Thereafter member settings and party-member links are the sources for parenting hatching.

## Share links

Apply `docs/sql/share-links.sql` after the core household, Parenting Time, and Childcare schemas. A share grant belongs to a household and its creating user, with a resource type, resource-specific categories or filters, expiry timestamp, private note, creation timestamp and unique SHA-256 token digest. Raw tokens are returned once on creation and are never persisted. The service-role-only table has RLS enabled and no browser access; deleting a household/user removes its grants.

Owner endpoints are relative to `/api/households/{householdId}/share-links` and require authenticated current household ownership. Individual reads/writes are additionally scoped to the creating user.

| Method | Request and response |
| --- | --- |
| `GET` | `{ links }` metadata overview, including private notes and numeric `viewCount` but never tokens/digests. |
| `POST` | `{ resourceType: "parenting_changes", expiresAt, note?, categories }` → `{ link, token }`. Requires a future expiry and at least one supported category. |
| `POST` | `{ resourceType: "childcare_schedule", expiresAt, note?, filters: { startDate, endDate, providerId, timeZone } }` → `{ link, token }`. The selected end date is included and must match the expiry date; provider ID `null` means all providers. |
| `PATCH ?id={id}` | `{ expiresAt?, note? }` → `{ link }`. Parenting category and childcare filter scopes are immutable; childcare expiry is locked to its selected end date. Create a different link for another scope. A past expiry disables access immediately. |
| `DELETE ?id={id}` | Permanently revokes the grant; returns 204. |

`POST /api/shared-links/resolve` is an anonymous read-only capability endpoint. Its dedicated `x-share-token` header carries the raw share token, not a Supabase login token. For older clients, the API accepts an authorization bearer only when the dedicated header is absent; an invalid dedicated header never falls back to another token. The server hashes it, checks the grant and current creator ownership, then returns an allowlisted resource projection. Parenting changes return `{ resourceType, expiresAt, timeZone, changes }`, with each change containing only `{ startAt, endAt, partyName, category, label }`. Childcare returns `{ resourceType, expiresAt, timeZone, startDate, endDate, providerName, occurrences }`; occurrences include effective date/provider, participant names, timing, and one-off action, but no record IDs. Childcare is resolved live using the saved range/provider filters and includes only dates from today through the selected end date. Invalid/expired/deleted grants return the same 404; unexpected backend failures return a generic 503 without sensitive details. The private sharing note is distinct from public record content. Atomic service-role-only RPCs handle management and redemption; each grant also holds a read-window timestamp and counter for the shared 60-reads/minute budget (429 with `Retry-After: 60`).

The optional JSON body `{ "viewId": "<UUIDv4>" }` records a page open on successful resolution; empty/omitted bodies perform uncounted refreshes. Unknown fields or invalid IDs are rejected. The browser generates an in-memory ID per mounted page, reuses it across retries/StrictMode, and stops sending it after the first valid response. Refreshing/reopening creates a new ID. The link row stores `view_count` (a nonnegative safe integer, saturating at 9,007,199,254,740,991) and at most 1,024 `recent_view_ids`, atomically updated under its existing lock. Replayed IDs outside that bounded window can count again. Counts measure successful server resolutions, not unique people or confirmed delivery/read receipts; holders can inflate them. No IP addresses, user agents, cookies or visitor identities are stored for this feature. Only owner metadata exposes `viewCount`; recipients see neither counts nor deduplication IDs. Migration initializes existing links to zero, preserves counts on rerun, and deletion removes both the count and IDs.

For `parenting_changes`, categories are `adjusted_handover`, `holiday`, and `diverse`. Reads use the moving half-open window `[now, expiresAt)`: change starts must be inside it and change ends are clipped to expiry. Ongoing changes are excluded; recurring rules and resolved responsibility are not shared. Results are live, so newly added matching changes appear until expiry. For `childcare_schedule`, the inclusive start/end dates and optional effective-provider filter are captured at creation; only future resolved occurrences within those bounds are returned, and later arrangement/override edits are reflected until expiry. See [security design](modules/ARCHITECTURE.md#share-links-implementation).

## Parenting time — persisted plan and server resolver

Parenting time models who is responsible for all children in a household. It is separate from childcare, ordinary `Event` records, and `DayConfiguration`. A `ParentingTimeParty` can optionally link to a `HouseholdMember` in the same household; it does not require one, so a co-parent need not be represented as a household member.

Apply `docs/sql/parenting-time.sql` after the core Supabase schema.

### Persisted model

- `parenting_time_parties`: household-owned named parties (for example, Mum and Dad), with an optional `memberId` link to a same-household `HouseholdMember` and an `active` flag. Parties can be renamed, linked, archived, and restored; archive preserves references from existing plans and changes. Standalone parties remain supported.
- `parenting_time_plans`: at most one household-wide plan, local effective-from date, optional inclusive effective-through date, IANA time zone, recurrence mode (`weekly` or `alternating`), activation state, compiled recurring rules, and the editable handover list. A handover has a stable UUID, ISO weekday (Monday = 1 through Sunday = 7), local time, `fromPartyId`, `toPartyId`, and optional `weekParity` (`odd` or `even`). Add one or more handovers; the resolver requires their recurring sequence to be consistent and to define responsibility across the entire week/two-week cycle. Handovers compile server-side into recurring rules, so gaps and overlaps between different parties are rejected. The legacy period-rule format remains supported for existing plans.
- `parenting_time_changes`: dated, half-open `[startAt, endAt)` timestamp interval, responsible party, and explanatory label. Changes must not overlap one another and take precedence over the recurring plan only within their interval.
- `parenting_time_calendar_settings`: legacy household display preferences (`showAwayHatching`, `householdPartyId`, `childMemberIds`). Retained for API compatibility and one-time migration; the calendar now uses member classification, per-child hatching preferences, and parenting-party member links instead. Children still share the household-wide schedule.

Recurring rule times are household-local wall-clock times in the plan's IANA time zone. When a wall time occurs twice at a daylight-saving transition the resolver uses the earlier occurrence; a nonexistent wall time is reported as invalid for that requested range. One-off change timestamps and resolver range bounds are timezone-bearing ISO 8601 date-times and are normalized to UTC.

Resolution starts at the plan's `effectiveFrom` local midnight; requests wholly before that date return no intervals. Existing dated changes prevent moving a plan's effective date past their start.

Alternating rules and handovers match the ISO calendar-week number of their start date: odd means weeks 1, 3, 5, etc.; even means weeks 2, 4, 6, etc. This intentionally follows ISO week numbering across year boundaries. The handover weekday determines parity, so an alternating weekend beginning Friday is selected by the Friday's week number. ISO years with week 53 have two consecutive odd-numbered weeks (53 and 1); the server validates the handover chain against that boundary as well as a regular two-week cycle. An omitted parity applies every week. Weekly plans cannot specify parity.

On save/activation, the API rejects invalid party references, weekday/time ranges, duplicate rule IDs, uncovered times, and recurring rules assigning different parties to overlapping times. The resolver also reports any persisted gaps or ambiguity rather than returning a partial schedule. Adjacent intervals with the same responsible party are coalesced, so a seamless same-party handover boundary is not shown as a change of responsibility. Each returned plan interval retains source parts identifying the recurring rule IDs; a one-off interval identifies its change ID and label.

### API

All paths are relative to `/api/households/{householdId}/parenting-time`. Requests use the household API's Supabase bearer token or `x-supabase-auth-token` header. Every read and write verifies household ownership and is scoped by `householdId`.

| Method | Suffix | Behavior |
| --- | --- | --- |
| GET | (none) | Reload persisted `{ parties, plan, changes }`. |
| POST | `/parties` | Create `{ "name": "Father", "memberId": "<optional same-household member UUID>" }` (repeat for Mother). |
| PUT | `/parties` | Edit `{ id, name, memberId, active }`; set `active: false` to archive or `true` to restore. |
| POST or PUT | `/plan` | Persist/replace and validate the household plan. `effectiveTo` is an optional inclusive end date; use `active: false` to save an inactive plan. |
| POST or PUT | `/changes` | Create a one-off interval or update one using its `id`. |
| DELETE | `/changes?id=<change UUID>` | Remove a one-off change. |
| POST | `/preview` | Resolve a draft plan without saving: `{ plan, startAt, endAt }` → `{ intervals }`, using the same server resolver and persisted changes. |
| GET | `/resolve?startAt=2026-10-08T00:00:00Z&endAt=2026-10-13T00:00:00Z` | Return resolved intervals and determination status for a range of at most 366 days. |
| POST | `/check` | Read-only advisory check: `{ partyId, startAt, endAt }` → `{ status, responsible, overlaps, reason? }`. |
| GET | `/calendar-settings` | Legacy API: read persisted `{ showAwayHatching, householdPartyId, childMemberIds }`, or disabled defaults. Not used by the current calendar. |
| PUT | `/calendar-settings` | Legacy API: validate and save the previous household display preferences. Not used by the current calendar. |

Create the representative plan (using returned party UUIDs) with its handover events:

```json
{
  "effectiveFrom": "2026-01-01",
  "timeZone": "Europe/Zurich",
  "recurrenceMode": "alternating",
  "active": true,
  "handovers": [
    { "weekday": 1, "time": "19:30", "fromPartyId": "<father UUID>", "toPartyId": "<mother UUID>" },
    { "weekday": 4, "time": "19:30", "fromPartyId": "<mother UUID>", "toPartyId": "<father UUID>" },
    { "weekday": 5, "time": "17:00", "fromPartyId": "<father UUID>", "toPartyId": "<mother UUID>", "weekParity": "even" },
    { "weekday": 7, "time": "19:30", "fromPartyId": "<mother UUID>", "toPartyId": "<father UUID>", "weekParity": "even" }
  ]
}
```

On an odd ISO Friday-week, Father's Thursday period continues through Sunday and ends Monday at 19:30 without an intervening handover. On an even week, Father hands over Friday at 17:00 to Mother, and Father resumes Sunday at 19:30. A dated change can replace responsibility during any selected interval, for example:

```json
{ "partyId": "<mother>", "startAt": "2026-10-09T18:00:00Z", "endAt": "2026-10-09T20:00:00Z", "label": "Agreed swap" }
```

Settings → Parenting Time provides household-wide party, recurring-handover, and dated-change management. Add or remove handovers as needed; each has a weekday/time, from/to parties, and a weekly, odd ISO-week, or even ISO-week recurrence. The handover list supports schedules such as weekday handovers combined with alternating weekends. It previews the next 14 days through `/preview`; persisted schedule views and the household calendar use `/resolve`. The resolver does not pre-generate future occurrences or create generic events. Ordinary household saves do not replace parenting-time data.

The calendar's Specials column renders only incoming handovers confirmed by adjacent resolved intervals with different parties, on the local day of the transition. Each entry shows the parenting icon and `Parenting`, then `HH:mm → Party`; hover details retain the interval and normal-plan/one-off-change provenance. Continuing responsibility, same-party changes, and clipped range starts without a confirmed predecessor do not create entries. All resolved intervals remain available for hatching and planning checks.

Responsibility checks reuse persisted plan resolution and half-open bounds: an event ending exactly at a handover does not overlap the next party's interval. `status: "determined"` includes `responsible: true` when any interval belongs to the selected active household party, otherwise `false`. `overlaps` preserve normal-plan or one-off-change provenance. Missing/inactive/invalid plans, unresolved responsibility, or ranges not fully covered by plan effective dates return `status: "cannot_determine"` and `responsible: null`, never a guessed no-conflict result. Malformed requests or invalid acting-party IDs are rejected. Checks are advisory, never event-creation restrictions; childcare is not a transfer of responsibility.

The event dialog's explicit personal-event opt-in and acting-party selection are development-only until authenticated users can be securely mapped to parenting parties. Selection is transient and is not an authorization claim. Calendar days and event form times use the browser's local timezone and are sent as timezone-bearing UTC timestamps; recurring parenting handovers remain resolved in the persisted plan timezone. All-day events include the last day through the following local midnight. The dialog checks the first occurrence only, not an entire event recurrence. Agents can invoke `check_parenting_responsibility` using an explicit party UUID within the authenticated household context; they must ask for that party instead of inferring “me”. Supabase privileged access remains server-side.

Optional absence hatching uses active parenting parties' optional links to current household members, not the acting-user party. Once at least one active party is linked to a household member, intervals assigned to active unlinked parties are shown as away. A non-null link to a missing member is unknown and remains unshaded, rather than being treated as explicitly unlinked. All household-linked parties count as within the household, so switching between them does not imply absence. With no household-linked party, hatching stays off rather than guessing.

It clips away intervals to each local calendar day and shades only members marked `isChild: true` with `hatchParentingAway: true`, using the actual day's duration (including DST) for proportional boundaries. Hand-off markers come only from adjacent resolved intervals that change parties. The decoration ignores pointer events and never filters, blocks, moves, or creates events; existing event cards are not a time-grid. In compact layouts it is applied only to the Events cell when filtering for a child who opted in. Unknown/uncovered periods and missing/inactive interval parties remain unshaded. Member settings survive reload through the authorized household API and do not affect agent responsibility checks or childcare.

## Childcare — implemented

Childcare is separate from `Event` records. Apply `docs/sql/childcare.sql` after the core Supabase schema.

### Persisted model

- `childcare_providers`: household-owned named provider with type `grandparent`, `individual_carer`, `daycare`, `school_programme`, or `other`, and an `active` boolean (default true). Providers are independent of contacts. Deactivation hides a provider from new selections, not from existing arrangements or resolved care; reactivate it to select it again.
- `childcare_arrangements`: provider, nonempty `childIds` (household member UUIDs), nonempty `weekdays` (ISO Monday = 1 through Sunday = 7), inclusive `startDate`, optional inclusive `endDate`, and `allDay`/`startTime`/`endTime`. One arrangement can cover multiple weekdays and multiple children, all sharing its provider and times. Different times require separate arrangements. There is no new child-role classification; callers choose participating household members.
- `childcare_overrides`: one row per `(householdId, arrangementId, originalDate)`, with action `add`, `cancel`, `replace`, or `move`. For cancel/replace/move, `originalDate` must be a date in the arrangement's weekly schedule. An `add` uses `originalDate` as an extra care date outside the weekly schedule, and inherits the chosen arrangement's provider, children, and timing (optional provider/timing fields can customize it). `move` requires a different `movedDate`; replacement provider and timing are optional for moves. `replace` requires provider and/or timing changes. Repeated writes replace that occurrence's entire override, not the weekly arrangement.
- All-day care has null times. Timed care requires increasing same-day `HH:MM` times. Overnight care is not supported. Dates and times are household-local wall-clock values, not UTC instants; the resolver uses UTC date arithmetic only to avoid timezone/DST drift.
- This first iteration deliberately supports simple weekly recurrence rather than RRULE parsing, alternating weeks, or holiday exclusions. Special days do not automatically cancel care.

Composite foreign keys enforce same-household providers and arrangements. SQL triggers validate household children and override source dates. Child validation and member deletion/transfer share a household-level transaction lock to prevent concurrent writes from leaving dangling references. Deleting or transferring a referenced member is rejected until its childcare arrangements are removed; household deletion still cascades. Childcare RLS allows authenticated household owners only, matching `households.created_by_user_id`. Azure Functions additionally authenticate and check ownership before accessing the server-side provider.

### API

All paths below are relative to `/api/households/{householdId}/childcare`; use the same Supabase bearer token or `x-supabase-auth-token` header as the household API. IDs in responses are server-generated UUIDs. Request-body IDs and `householdId` cannot override route scoping.

| Method | Suffix | Behavior |
| --- | --- | --- |
| GET | (none) | Reload persisted `{ providers, arrangements, overrides }`. |
| POST | `/providers` | Create `{ "name": "Grandparents", "type": "grandparent" }`. |
| PUT | `/providers` | Edit `{ id, name, type, active }`; deactivate/reactivate with `active: false/true`. |
| POST | `/arrangements` | Create a validated weekly arrangement (example below). |
| PUT | `/arrangements` | Edit a weekly arrangement using `id` and all arrangement fields. |
| POST | `/preview` | Resolve a draft without writing: `{ arrangement, startDate, endDate }` → `{ occurrences }`. Include the existing arrangement `id` when editing to apply its saved overrides. Range limit is 366 days, as for `/occurrences`. |
| PUT | `/overrides` | Set or replace one scheduled occurrence's change, or add a date to an arrangement outside its weekly schedule. |
| GET | `/occurrences?startDate=2026-10-01&endDate=2026-10-31` | Return `{ occurrences }` for an inclusive range of at most 366 days. |

Create an arrangement using the returned provider UUID and existing member UUIDs:

```json
{
  "providerId": "<provider UUID>",
  "childIds": ["<child member UUID>", "<another child member UUID>"],
  "weekdays": [1, 3],
  "startDate": "2026-10-01",
  "endDate": null,
  "allDay": false,
  "startTime": "11:45",
  "endTime": "13:30"
}
```

For all-day care, use `"allDay": true` and omit both times. Example occurrence overrides:

```json
{ "arrangementId": "<arrangement UUID>", "originalDate": "2026-10-06", "action": "add" }
```

The added day inherits the arrangement's provider, children, and timing. It can optionally specify `providerId` and timing fields to customize that date. To remove it, replace the same unscheduled date's override with `"action": "cancel"`.

```json
{ "arrangementId": "<arrangement UUID>", "originalDate": "2026-10-05", "action": "cancel" }
```

```json
{
  "arrangementId": "<arrangement UUID>",
  "originalDate": "2026-10-05",
  "action": "replace",
  "providerId": "<replacement provider UUID>",
  "allDay": false,
  "startTime": "12:00",
  "endTime": "14:00"
}
```

```json
{
  "arrangementId": "<arrangement UUID>",
  "originalDate": "2026-10-05",
  "action": "move",
  "movedDate": "2026-11-03"
}
```

Provider-only changes inherit normal timing. A partial timed change inherits omitted times from the arrangement; switching from all-day to timed care requires both times. Switching to all-day clears times. Cancelling cannot include provider/time replacements.

### Resolution and boundaries

The occurrences endpoint reads persisted arrangements and overrides, never generic events. The preview endpoint validates a supplied draft against household providers and members, then uses the same resolver with that draft and any existing overrides; it does not save anything. An added day resolves at its own date without changing the arrangement's weekly schedule or effective date bounds. Cancellation removes only its occurrence. Replacement preserves the original date. A move suppresses the original date and appears at its destination even when the source date is outside the requested range or the destination is beyond the arrangement's normal bounds. The stable occurrence ID is `<arrangementId>:<originalDate>` (new unsaved previews use `preview` as the arrangement ID). Results contain `householdId`, `arrangementId`, `originalDate`, effective `date`, `providerId`, `childIds`, timing, and nullable `overrideAction`, sorted by effective date, start time, and ID. The authenticated occurrences API also provides the resolved provider name for calendar display.

Overlapping arrangements and moves onto another scheduled day remain separate occurrences; no capacity/conflict inference is performed. Arrangement edits retain saved overrides. Changing weekdays or effective dates to exclude an override's original date is rejected both by the API (including previews) and the database, rather than silently discarding the change.

Settings → Childcare exposes provider management, weekly arrangement editing with multiple children, draft previews, upcoming single-occurrence changes, and the ability to add a date to a selected arrangement. Historical resolved care is read-only in Settings. Provider schedules offer chronological lists and monthly calendars for custom inclusive ranges up to 366 days and selection of active or inactive providers. Filtering uses the effective `providerId` from persisted resolved occurrences, not the base arrangement provider; moved and replacement care therefore appears under the effective provider/date, including moves from outside the range. Both views preserve shared children, timing, and one-off labels. The **Share resolved care** action creates a live link from the applied date/provider filters; its expiry is the inclusive range end, and recipients see only future resolved care. The household calendar displays resolved all-day and timed childcare for its visible range, including provider, children, and one-off changes. The read-only `get_childcare_coverage` agent tool returns explainable resolved coverage for a requested range. The current model has no descriptive arrangement name or notes. Cancelled occurrences are listed separately because they are excluded from resolved care. Deleting arrangements and clearing overrides are not exposed. Ordinary household saves do not replace childcare data.

Arrangement saving requires a successful preview. Changing the draft or preview dates invalidates that preview; review the refreshed results before saving. Previews are advisory rather than reservations or conflict checks.

Run focused regression tests from the repository root with `npm run test:api`; run `npm run build` for workspace build verification. Tests cover weekly resolution, multiple children, added days, cancellations/replacements/moves, range boundaries, invalid input, household authorization, provider paging, provider activation/editing, arrangement editing, non-persisting previews, API persistence/reload, and existing health/household reads using a mocked Supabase transport.
