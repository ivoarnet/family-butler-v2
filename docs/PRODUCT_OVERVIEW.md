# Family Butler Product Overview

Family Butler helps households coordinate the people and plans involved in family life. The product is organized around household-focused modules, with agents as the primary way to access and manage functionality.

## Product principles

- **Agent-first access:** functionality across modules is intended to be available through one or more agents. Agents should understand the relevant household context and perform actions through permission-checked product capabilities.
- **Clear module boundaries:** modules describe related user needs and workflows; common household concepts such as members, contacts, and calendar data can be shared across modules.
- **Honest implementation status:** distinguish shipped functionality from planned work. A module description is not a promise that all of its capabilities are implemented or agent-accessible today.

## Core household and calendar capabilities — implemented

**Family Calendar** is the main module. **Childcare** and **Shared Parenting** (called **Parenting Time** in the current app) are its sub-features, not separate peer modules. Households, members, and contacts are shared foundations. The swipeable left-side module menu contains main modules: **Calendar**, **Shop & Cook**, **Tasks**, and **Study Planner**. Childcare and Parenting Time remain in Settings, and Reports & exports keeps its existing header shortcut. Existing calendar workflows remain available.

See [Modular architecture and developer guide](modules/ARCHITECTURE.md) for module boundaries, navigation conventions, step-by-step integration, cross-module reads/events, and external-integration guidance.

Navigation is closed by default on every screen size. Click or drag the small left-edge notch inward, or use the header module icon, to open the glass-style swipeable overlay. No permanent rail reduces the calendar's available width.

The current product supports:

- Creating and managing households, and organizing household members.
- Explicitly marking members as children and recording optional school building, class, main room, and configured subjects in Settings → Members; these are member attributes, not school-management workflows.
- Maintaining household contacts, including birthday details.
- Defining event types and creating household calendar events associated with members. Events support all-day or timed scheduling, recurrence, location, and notes.
- Displaying events in a shared calendar and marking configured special days.
- Opening the Reports & exports workspace, reserved for future report types and export formats.
- Using the agent chat for supported tasks involving contacts, birthdays, events, and day configurations. The agent currently supports text and PDF/image attachments; its available actions do not yet cover every web-app capability.

See [Data Model](DATA_MODEL.md) for current domain and persistence details, and [Agent Chat Tools Guide](agentic/AGENTIC_TOOLS_GUIDE.md) for the actions currently exposed to the agent.

## Childcare — Settings, calendar, and agent read coverage implemented

Childcare Planning helps households organise recurring care arrangements provided by grandparents, individual carers, daycare centres, and school programmes. Its authenticated household API persists providers, weekly all-day or timed arrangements with one or more children, and one-off added days, cancellations, replacements, and moved dates. A server-side resolver returns effective occurrences for a selected date range without creating calendar events. The household calendar displays resolved care with the provider, participating children, timing, and one-off adjustments. Agent chat can read explainable resolved coverage for a requested date range through a household-scoped server-side tool.

Settings → Childcare supports creating, editing, deactivating, and reactivating providers; creating and editing weekly arrangements with participating children; reviewing resolved draft occurrences before saving; adding a care date to a selected arrangement; and cancelling, replacing, or moving a single upcoming occurrence. Recurring care and one-off changes are labelled separately. The calendar shows all-day and timed resolved care in its visible two-week range. The `get_childcare_coverage` agent tool reads persisted resolved coverage; it does not make care changes.

Settings → Childcare also provides a provider-centred resolved list and monthly calendar. The default is List with a three-calendar-month range starting today (ending the day before the date three months later, with month-end clamping). Use a provider's **View schedule** action or the **Schedule provider** selector (including inactive providers), choose an inclusive date range, and select **Show care**. Both views show effective providers/dates, all participating children, all-day or timed care, and recurring versus one-off adjustments. Cancelled care is excluded from appointments and listed separately. **Share resolved care** creates a live link using the applied date and provider filters, with expiry on the selected inclusive end date; recipients see future resolved care only. These views reload persisted care through the existing resolver API; no new agent actions are added.

Payments, booking, capacity, and attendance are outside this implementation. See [Childcare model and API](DATA_MODEL.md#childcare--implemented) and [Supabase setup](SUPABASE.md#childcare-migration).

## Parenting Time — Settings, calendar, and advisory responsibility checks implemented

Parenting Time helps separated or divorced parents plan when all children in a household are scheduled to be with each parenting party. Settings → Parenting Time supports creating, editing, archiving, and restoring parties; defining a recurring schedule from one or more handovers (weekly, odd ISO weeks, or even ISO weeks); previewing the upcoming schedule through the server-side resolver; and adding, editing, or removing dated changes for a selected period. The plan applies to all children in the household and is for practical planning, not legal advice or proof of custody.

The share icon above **Changes for a period** creates a read-only link for selected change categories, with a chosen expiry date and an optional private owner note. Anyone holding the link can view it without signing in. Only changes whose start/handover is still in the future are included, with their displayed end clipped to the link expiry; ongoing and historical changes and the recurring schedule are not shared. Links show live matching changes, including later additions. The central **Settings → Shared links** table lists all shares for the selected household, with their resource, scope, expiry, private note and view count, and supports expiry/note edits and deletion. Views count successful page opens, not automatic refreshes or unique visitors. Sharing screens use Swiss `dd.mm.yyyy hh:mm` dates with 24-hour time. Parenting Time has no separate overview button. Event and Childcare sharing, and sharing through agents, remain planned. See [share-link behavior and security](modules/ARCHITECTURE.md#share-links-implementation) and [migration setup](SUPABASE.md#share-links).

The household calendar loads persisted resolved intervals for its visible two-week range, separately from events and childcare. The Specials column shows only confirmed parenting handovers: an icon with **Parenting**, then the local time and incoming party (for example, **17:30 → Dad**). Continuing periods and same-party adjustments do not create Specials entries; the calendar does not infer a handover at a clipped range boundary. Hover over a handover for the full interval, one-off adjustments, and handovers, like childcare entries. These details are also included in the accessible label. Resolved intervals continue to drive child-column hatching and responsibility checks independently of these handover-only entries. The read-only `check_parenting_responsibility` agent tool checks an explicitly supplied household parenting party against a proposed timestamp range and explains overlaps or why responsibility cannot be determined. It never infers who “me” is.

Settings → Members records child classification, optional school building (for example, `Sagen`), school class (for example, `3f`), main room, and that child's school subjects. Each child can opt into **Hatch background when parenting is not with a household member**, off by default. The calendar uses parenting parties' optional member links, configured in Parenting Time: all active parties linked to a household member count as within the household. No separate calendar party or child-column selector is needed, and this is not a signed-in user's identity mapping or a child-specific schedule. Once a household-linked party exists, intervals assigned to active unlinked parties get a subtle, time-clipped background behind opted-in child members' events, with hand-off markers. With no household-linked party, hatching stays off. Events remain clickable and editable; childcare, special days, and responsibility checks are unchanged. Full-day absence fills the cell; partial-day bounds are proportional daily cues, not event positioning on a time-grid. Compact calendars show the cue only when filtering for an opted-in child. Unknown periods and inactive/missing parties are never shaded. Apply the [member-details migration](SUPABASE.md#parenting-time-migration) before using this version.

The event dialog offers an optional personal-event responsibility check. Until secure user-to-party mapping exists, party selection and warnings are development-only (`npm run dev`); production explains that identity cannot yet be determined. Warnings never block saving, and only the proposed first occurrence of a recurring event is checked. Childcare does not transfer parenting responsibility. Automated reminders, messaging, approvals, and parenting arrangement changes through agents remain out of scope. See [Parenting time model and API](DATA_MODEL.md#parenting-time--persisted-plan-and-server-resolver).

## Shop & Cook — grocery lists and Bring! synchronization

The Shop & Cook workspace owns household grocery lists, with inline item entry, optional specifications (such as quantity), editing, removal, and check-off. Unchecked items appear first in **To buy**; checked items appear below in **Last used** and can be unchecked to return them to shopping. Lists remain usable without Bring! credentials or during a provider outage. A server-side adapter connects a household's configured Bring! account to existing Bring! lists, imports their items, and synchronizes pending local changes and remote changes with durable retry state. A manual Sync action is available alongside background polling where an Azure Functions timer host is configured.

Its main-workspace header follows Calendar: the module icon opens side navigation, the settings icon opens grocery list and connection settings, and the account avatar offers the same profile, household-management, and logout actions. There is no back button on the main grocery workspace.

Lists can be deleted after confirmation, removing their local items and synchronization state without deleting a linked Bring! list or its contents.

Linked lists obtain item icons from Bring's catalog/details during sync, without hardcoded product mappings. Safe references are cached for later reads; items without metadata or with unavailable images use a local fallback.

Shop & Cook → Settings also lists the household's grocery lists, supports creating and renaming local lists, and shows whether each list is local, linked to Bring!, synced, pending, or unavailable. These controls remain available in the shopping workspace too. List names are local display names; renaming does not rename the remote Bring! list.

Settings lets the household owner save and test a Bring! connection or disconnect it. Credentials are encrypted server-side, never returned to the browser, and require a server-managed encryption key. Saving a replacement account or disconnecting unlinks existing Bring! list mappings while preserving local shopping content; link lists again after an account change. Server-configured accounts remain supported as a fallback.

Create remote lists in Bring! first, then link them in Shop & Cook: the maintained Node client does not expose remote list creation. Local lists do not require a remote counterpart. Pending local edits win conflicts on the same item; Bring!'s purchase/recent lists correspond to unchecked/checked items. Item names identify items within a Bring! list, so duplicate names are not separate purchases; use the specification for quantities. Disconnect preserves local data and stops synchronization. Grocery actions are not yet available through agent chat; cooking and recipes remain planned.

See [Shop & Cook integration](modules/ARCHITECTURE.md#shop--cook-implementation), [data model](DATA_MODEL.md#groceries), and [setup](SUPABASE.md#groceries-and-bring).

## Tasks — member-assigned Kanban and coin leaderboards implemented

The Tasks workspace supports creating, editing, and deleting household tasks assigned to one family member, with a non-negative integer coin reward and an optional due date. Cards show the title, top-right coin reward, and member avatar. Drag anywhere on a card (except its edit/delete controls) with a mouse or touch to move between **To do**, **In progress**, and **Done**, or reorder within a column; keyboard controls on the focused card provide the same operations. Board state and ordering persist through the household-scoped API.

Tasks can be single, daily, or weekly. Recurring tasks require a due date. The first completion preserves the completed occurrence and creates the next dated occurrence in To do; reopening and completing it again does not create another copy. A daily series can earn coins only once per UTC day and a weekly series only once per UTC week; reopening and re-completing the same occurrence remains possible but does not award it again. Completion records an immutable coin earning in the generic household ledger, and the board footer shows the top three current UTC week and month earners with current member avatars. Recurrence is date-based, not an elapsed-hours timer, and no background job is required.

Agent chat can list open tasks, create tasks, and complete a clearly matching open task from a user's reported activity. Agent-created tasks default to one coin and a due date three UTC workdays ahead (weekends skipped) unless the user specifies otherwise; an unspecified assignee defaults to the first household member. After a successful completion, the agent reports the task's recorded coin reward. For upcoming events that imply preparation, the agent checks for duplicate open tasks and asks before creating a suggested task.

Spendable coin balances/payouts and Calendar indicators remain planned and are not shipped. Open-task reads already support inclusive date-range and member filters for later Calendar integration. See [Tasks implementation](modules/ARCHITECTURE.md#tasks-implementation), [task data model](DATA_MODEL.md#tasks), and [migration setup](SUPABASE.md#tasks).

## Study Planner — household tests and printable learning objectives implemented

The Study Planner stores tests associated with a child and a subject configured for that child, learning objectives, and an optional test date. Add the test and objectives before the date is known, then announce the date later by editing the test. **Prepare slips** creates one printable objective sheet for the selected child; the slip includes the child's name, subject, test name, date or “to be announced,” and objectives. Tests can be edited and deleted. The API is household-owner authenticated and revisions protect concurrent edits. Agent workflows and student accounts are not implemented.

See [Study Planner data model](DATA_MODEL.md#study-planner) and [migration setup](SUPABASE.md#study-planner).

## Planned modules

- **Gamification:** future spendable Family Coins and reactions to committed events from other modules. Task coin earnings and their weekly/monthly leaders are implemented in Tasks; broader rules and mechanics are not defined in this release.

Broader Gamification, Tasks' Calendar integration, and cross-module event/outbox infrastructure remain unimplemented. See the [module concept](modules/ARCHITECTURE.md) for the proposed contracts and assumptions about family-level enablement and a growing menu.

## Managing module documentation

This document is the product-level index and source of truth for module names, summaries, and roadmap status. When a module grows beyond a short overview, add a focused document under `docs/modules/` and link it here.

For each module, document:

- Its user need, scope, and status (implemented, in progress, or planned).
- Core concepts and the module's boundaries with shared household capabilities and other modules.
- Agent workflows and the product capabilities/tools that support them; clearly label planned agent coverage.
- Relevant implementation, data-model, and API documentation.

Keep descriptions of current behavior grounded in the implementation. Update this overview and any affected module documentation when scope, status, or agent support changes.
