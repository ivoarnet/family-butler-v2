# Changelog

## Unreleased

- Grouped Study Planner tests into side-by-side columns by assigned child, stacking the columns with child headings on narrow screens. Updated screenshot: [Study Planner member columns](https://github.com/user-attachments/assets/89114f1b-609f-4821-8186-04554ca1acbc).

- Added the Study Planner module for child-specific tests, configured school-subject choices, learning objectives, later test-date announcements, and printable objective slips. Settings → Members now records school room and subjects as well as building/class. Rerun the member-details, core-entity, and Study Planner migrations; agent workflows remain planned. Updated screenshot: [selected child's objective slip](https://github.com/user-attachments/assets/7c71c622-5bd3-48ea-af21-675cd3f6859b).

- Standardized action icon colors to use theme text tokens across light and dark modes. Updated screenshot: [Study Planner dark-mode actions](https://github.com/user-attachments/assets/3d8719da-22d2-4347-a5be-113121c8d8d1).

- Changed shared childcare and parenting views from cards to accessible tables, and displayed care dates/times in Swiss format. Updated screenshot: [shared care table](https://github.com/user-attachments/assets/8deecb8e-b904-41a2-b9aa-f3b0e1c52a5c).

- Added sharing for filtered resolved care, with provider-specific default notes and expiry tied to the selected end date. Shared views include only future occurrences in the chosen provider/date range. Updated screenshot: [resolved-care sharing](https://github.com/user-attachments/assets/3492a969-bb27-44cd-b04e-68dfb6212a38).

- Removed the repeated expiry timestamp below the sharing dialog's date picker, retaining invalid-date and expired-link warnings. Updated screenshot: [sharing modal](https://github.com/user-attachments/assets/57ad3d1b-b6be-4cc2-8663-82e337f1827d).

- Moved detailed create/edit sharing guidance into a title info-icon tooltip, with keyboard and touch access. Kept concise privacy, expiry, and copy-now messages visible. Updated screenshot: [compact sharing modal](https://github.com/user-attachments/assets/98143675-c091-464d-b914-ae7488fbb386).

- Sharing screens now use Swiss `dd.mm.yyyy hh:mm` dates and 24-hour time. Added an owner-only **Views** counter for successful page opens, excluding automatic refreshes. Re-run `docs/sql/share-links.sql` before deployment; existing counters start at zero. Updated screenshots: [owner view counts](https://github.com/user-attachments/assets/833d6ee3-2cc3-42e3-8135-d0423199f886), [recipient dates](https://github.com/user-attachments/assets/4ce0a528-c169-4ec9-abe4-821fa1389808).

- Moved Shared links guidance into the existing title info-icon tooltip to keep the table compact. Updated screenshot: [shared-links info icon](https://github.com/user-attachments/assets/dc191c1b-377d-4ec0-bee4-ff64b98bd907).

- Moved share management to a central **Settings → Shared links** table for all resource types, leaving only the share icon above Parenting Time changes. Recipient pages now retain the URL fragment for reload, use a dedicated share-token header, and retry unexpected backend failures instead of reporting them as invalid links. Updated screenshots: [central shared-links table](https://github.com/user-attachments/assets/671d0f24-54e8-4c6a-b7d2-b45f74d27cd0), [parenting share icon](https://github.com/user-attachments/assets/b37b0eba-dafd-4d93-a07e-3eef191f6c23).

- Added secure, login-free links for future Parenting Time changes, with a reusable sharing dialog, category selection, expiry, private owner notes, and an edit/delete overview. Links show live future changes only and limit displayed ends to expiry. Apply `docs/sql/share-links.sql` before deployment; configure perimeter abuse limits as described in `docs/SUPABASE.md`. Event/Childcare sharing and agent actions remain planned. Updated screenshots: [sharing dialog](https://github.com/user-attachments/assets/2e1ed19f-7c57-4ed0-8e3e-60b1e4ee8b6d), [owner overview](https://github.com/user-attachments/assets/0e098919-d5b6-4fda-ba1f-eda6af01c0a1), [mobile recipient view](https://github.com/user-attachments/assets/5c5a49d1-8f05-4cb9-9595-c44d678620f6).

- Preserve the reason text when changing a parenting-time category. Updated screenshot: [category and preserved reason](https://github.com/user-attachments/assets/d7526184-13f9-4f92-ad88-10f29a7bdfee).

- Show ongoing and upcoming parenting-time changes in chronological order, with a category filter and editable default reasons. Re-run `docs/sql/parenting-time.sql` to add categories to existing databases. Updated screenshots: [changes list](https://github.com/user-attachments/assets/0a168b5f-11b4-4341-8a03-a1e8863c6b15), [category and reason](https://github.com/user-attachments/assets/d32cf39f-c2a1-461d-bacb-8d190e7c64a4).

- Added an immutable, source-neutral household coin-earnings ledger, daily/weekly recurrence period limits, and top-three current week/month leaderboards on the Tasks board. Leaderboards display current member profile details without duplicating them in the ledger. Updated screenshot: `docs/screenshots/tasks-leaderboard.png`.

- Reorganized the mobile Tasks board into In progress, To do, and Done lanes, added compact card status badges, and enabled status changes when editing tasks. Updated screenshot: `docs/screenshots/tasks-kanban-mobile.png`.

- Extended Tasks lane backgrounds to fill the viewport below the header and board controls, while allowing long task lists to grow naturally. Updated desktop, mobile, and drag screenshots: `docs/screenshots/tasks-kanban.png`, `docs/screenshots/tasks-kanban-mobile.png`, and `docs/screenshots/tasks-kanban-drag.png`.

- Made the entire task card draggable without a handle, keeping edit/delete actions independent and taps non-mutating. Coin rewards now sit at the top right in cards and drag previews. Updated screenshots: `docs/screenshots/tasks-kanban.png`, `docs/screenshots/tasks-kanban-mobile.png`, and `docs/screenshots/tasks-kanban-drag.png`.

- Task cards and floating drag previews now display the uploaded `frontend/public/family-coin.svg` artwork, retaining accessible coin-amount labels. Updated screenshots: `docs/screenshots/tasks-kanban.png`, `docs/screenshots/tasks-kanban-mobile.png`, and `docs/screenshots/tasks-kanban-drag.png`.

- Added a floating task-card preview that follows mouse/touch dragging, with a highlighted destination swimlane and insertion marker. Card details share the normal task-card rendering; cancelling/dropping removes the preview. Updated screenshot: `docs/screenshots/tasks-kanban-drag.png`.

- Centralized shared date/time picker popup colors, including calendar text, controls, selection, and an opaque theme surface for dark mode. Added light/dark desktop and mobile date-picker regression coverage. Updated screenshots: `docs/screenshots/date-picker-dark.png` and `docs/screenshots/date-picker-dark-mobile.png`.

- Replaced task-card “coins” text with a coin icon beside the reward amount, retaining accessible coin labels. Updated screenshots: `docs/screenshots/tasks-kanban.png` and `docs/screenshots/tasks-kanban-mobile.png`.

- Added the Tasks module: member avatars, coin rewards, single/daily/weekly occurrences, and persisted To do/In progress/Done ordering with mouse/touch drag-and-drop and keyboard alternatives. Apply `docs/sql/tasks.sql` before deployment; legacy global tasks remain untouched. Coin payouts, Calendar integration, and agent workflows remain planned. Updated screenshots: `docs/screenshots/tasks-kanban.png` and `docs/screenshots/tasks-kanban-mobile.png`.

- Matched grocery settings to the shared settings-table layout with compact rename actions, and moved secondary guidance into title info icons like Parenting settings. Updated screenshot: `docs/screenshots/bring-connection-settings.png`.

- Added grocery-list creation and renaming to Shop & Cook settings, with an overview showing each list's Bring! link/sync status. Existing shopping-workspace controls remain available. Updated screenshot: `docs/screenshots/bring-connection-settings.png`.

- Replaced hardcoded grocery icon mappings with Bring catalog/item-detail metadata persisted during synchronization, with validated image references and local fallback. Rerun `docs/sql/groceries.sql` and `docs/sql/bring-connections.sql`, deploy updated API/worker code, then sync linked lists. Updated screenshot: `docs/screenshots/grocery-lists.png`.

- Replaced grocery checkboxes with card-click toggles, with keyboard support and separate edit/remove actions. No visible check flag is shown. Updated screenshot: `docs/screenshots/grocery-lists.png`.

- Refreshed grocery lists with inline item entry and Bring-inspired item tiles: unchecked items appear first under “To buy,” and checked items move to “Last used” for reuse. Known products use Bring-hosted icons with a local fallback when unavailable. Updated screenshot: `docs/screenshots/grocery-lists.png`.

- Added confirmed local grocery-list deletion (linked Bring! lists remain untouched) and theme-aware grocery action icons for dark mode. Rerun `docs/sql/groceries.sql` before deploying. Updated screenshot: `docs/screenshots/grocery-lists.png`.

- Matched Shop & Cook settings navigation to Calendar settings, with back and home icons in the header and no duplicate back button in the content. Updated screenshot: `docs/screenshots/bring-connection-settings.png`.

- Matched the Shop & Cook grocery header to Calendar: module navigation icon, grocery-settings icon, and the same account avatar menu for profile, households, and logout, without a back button. Updated screenshot: `docs/screenshots/grocery-lists.png`.

- Fixed SWA API packaging so workspace dependency hoisting cannot omit the Bring! SDK. Deferred optional client loading to keep connection settings and local grocery handlers available if the SDK cannot load.

- Added Shop & Cook connection settings for write-only Bring! credential entry, connection testing, and household disconnect. Credentials are encrypted server-side; account replacement/disconnect preserves local items and clears remote mappings. Rerun `docs/sql/groceries.sql`, apply `docs/sql/bring-connections.sql`, and configure `BRING_CREDENTIALS_KEY` on updated API/worker hosts. Updated settings screenshot: `docs/screenshots/bring-connection-settings.png`.

- Added Shop & Cook household grocery lists with item editing/check-off, optional server-side Bring! linking/import and bidirectional synchronization, durable pending changes/retries, and mocked client tests. Apply `docs/sql/groceries.sql`; configure optional `BRING_ACCOUNTS_JSON` only server-side. Bring! list creation remains in Bring!; unattended polling needs a timer-capable Functions host rather than SWA managed APIs. Updated UI screenshot: `docs/screenshots/grocery-lists.png`.

- Added Parenting as a List view on the calendar dashboard, with centered tabs above the filter and results sections, separate From/To filters, and a default three-month range. Updated screenshot: `docs/screenshots/dashboard-parenting-list.png`.
- Replaced the dashboard Month view with a three-month Childcare List, including provider filtering, Week/Day/Time/Specials/Provider/Actions columns, centralized day-configuration icons with record titles but no category text, an occurrence-edit action, and separate list navigation, filters, and grid. Updated screenshot: `docs/screenshots/dashboard-childcare-list.png`.

- Replaced the permanent desktop rail with an on-demand glass-style overlay at every screen size. A small left-edge notch opens it by click, keyboard, or inward drag; the header icon remains available and focus returns to the opening control. Updated screenshot: `docs/screenshots/module-navigation.png`.

- Added a fixed module rail on wide screens (1200px+), expanding to module names on hover or keyboard focus. Names stay visible on extra-wide screens (1600px+); smaller screens retain swipe navigation. Updated screenshot: `docs/screenshots/module-navigation.png`.

- Replaced the hamburger menu and duplicate calendar badge with one clickable active-module header icon, shared with the navigation pane through the module registry. Updated screenshot: `docs/screenshots/module-navigation.png`.

- Made the swipeable module menu a narrow icon-only rail with vertically centered Calendar and Tasks icons, accessible labels, and tooltips. Tasks remains disabled and identified as coming soon. Updated screenshot: `docs/screenshots/module-navigation.png`.

- Added an icon-based, swipeable left-side menu for main modules only: Calendar and Tasks (disabled, coming soon). Childcare and Shared Parenting (Parenting Time) remain in Settings; Reports & exports retains its header shortcut. Documented module boundaries, development conventions, future cross-module reads/events and Bring! integration, with family-level enablement deferred. Updated screenshot: `docs/screenshots/module-navigation.png`.

- Standardized dialog secondary actions, Swiss German date-only pickers, 24-hour/5-minute time pickers, and accessible free-choice color controls. Calendar Specials now share an icon/title/subtitle layout. Updated screenshots: `docs/screenshots/shared-form-controls.png`, `docs/screenshots/shared-form-controls-mobile.png`, and `docs/screenshots/calendar-specials-layout.png`. See `docs/STYLEGUIDE.md` for display and serialization behavior.
- Aligned Childcare Provider and Arrangement add buttons with Parenting settings by using the shared add icon. Updated screenshot: `docs/screenshots/childcare-settings-add-button-icons.png`.
- Moved longer Parenting Time and Childcare guidance behind keyboard- and touch-accessible info buttons beside related headings. Updated screenshot: `docs/screenshots/settings-guidance-info-icons.png`.
- Removed parenting status and hatching guidance messages from the calendar. Updated screenshot: `docs/screenshots/calendar-parenting-notices-hidden.png`.
- Added a dedicated Reports & exports workspace as a home for future report types and export formats. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/reports-exports-page.png`.
- Added month navigation to the household calendar. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/monthly-calendar-view.png`.
- Show only confirmed parenting handovers in the calendar's Specials column, with the parenting icon/title and `HH:mm → Party` on the next line. Continuing periods and same-party changes no longer add entries; hatching and responsibility checks are unchanged. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-parenting-time.png`.
- Moved child classification to Settings → Members and added optional school building/class details and a per-child parenting hatch switch. Hatching now uses parenting parties' optional household-member links, without separate calendar party/child-column selectors. Apply `docs/sql/household-member-details.sql`; legacy explicit selections are migrated once. Updated screenshots: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/member-child-school-details.png` and `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-parenting-hatching.png`.

- Added persisted Parenting Time calendar-display settings for an explicit household party and child columns. Optional subtle hatching shows resolved other-party responsibility behind events with hand-off markers; unknown periods stay unshaded and event interactions remain unchanged. Rerun `docs/sql/parenting-time.sql` before using the setting. Updated screenshots: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-parenting-hatching.png` and `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/parenting-calendar-display-settings.png`.

- Replaced visible parenting period ranges with incoming hand-off times; continuing periods and same-party adjustments retain the party label without a time. Full intervals remain available on hover. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-parenting-time.png`.

- Simplified parenting entries in Specials to show only title and time, with interval, adjustment, and handover details on hover like childcare records. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-parenting-time.png`.

- Removed parenting-time card borders in Specials and matched childcare's compact icon, text, and separator styling while retaining expandable handover details. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-parenting-time.png`.

- Displayed persisted parenting responsibility in the household calendar, with distinct expandable entries, handovers, and one-off adjustment labels. Added authorized, read-only API/agent responsibility checks and optional non-blocking personal-event warnings with explicit development-only party selection. Updated UI screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-parenting-time.png`.

- Replaced the fixed Parenting Time period editor with a flexible recurring-handover list using shared Settings form styling. Aligned Settings actions with existing icon buttons, displayed party transitions as a single “From → To” value with distinct-party selection, right-aligned action headers, moved schedule preview to its own section at the bottom, and added a Monday-first combined date/time picker with a 24-hour clock for dated changes. Updated UI screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/parenting-time-handovers.png`.
- Defaulted childcare schedules to List with a three-calendar-month range starting today. Updated UI screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/provider-childcare-defaults.png`.

- Added provider-centred resolved childcare lists and calendars in Settings, including inactive providers, custom date ranges, shared children, and effective one-off changes. Removed date-preset links in favour of the range controls. Updated UI screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/provider-childcare-schedule.png`.

- Added an arrangement-specific one-off action to add childcare on an unscheduled date without changing the weekly arrangement. Updated Settings screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/settings-childcare.png`.
- Displayed persisted resolved childcare in the household calendar with provider/child labels and one-off move/replacement details, and added the read-only `get_childcare_coverage` agent tool. Updated UI screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Replaced card-style childcare calendar entries with compact inline care indicators and placed occurrences in each participating child’s wide-calendar column. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Updated childcare calendar presentation: wide member columns now use right-edge vertical provider bars with hover details; compact day cells show a single horizontal provider row. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Made childcare indicators more compact across calendar layouts: only the CARE label and provider remain visible, with times, children, and one-off changes available on hover. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Renamed Birthdays to Specials, added ChildCare icons beside childcare providers, and ordered childcare before birthdays in Specials. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Kept childcare exclusively in Specials across calendar sizes, showing participating child names alongside providers and retaining details on hover. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Styled birthdays in Specials like childcare entries and added the Cake icon. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Matched separators between Specials entries to the calendar table-border color.
- Hid the mobile Specials label on dates without childcare or birthday entries. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/calendar-mobile-day-grouped.png`.
- Changed childcare and birthday icons to use the primary text color, consistent with light and dark themes. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/household-calendar-childcare.png`.
- Aligned Childcare Settings with the other Settings grids using shared card styling, right-aligned icon actions, and styled add buttons. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/settings-childcare.png`.
- Added Settings → Childcare for provider editing/deactivation/reactivation, weekly all-day/timed arrangements with multiple children, non-persisting server-resolved previews, and single-occurrence cancellations/replacements/moves. Existing installations must rerun the childcare SQL migration. Updated UI screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/settings-childcare.png`.
- Added household-scoped childcare persistence, owner-based RLS, and an authenticated API for weekly all-day/timed arrangements with multiple children and one-off cancellation, replacement, and move overrides. Effective occurrences resolve server-side from persisted data, separately from events; UI, calendar, and agent integration remain planned.
- Matched time-picker background, corner radius, text, labels, and borders with other dialog fields. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/event-dialog-time-fields-dark.png`.
- Moved event time pickers beside the **All day** toggle and added an updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/event-dialog-times-beside-all-day.png`.
- Added opt-in multi-day events with inclusive end dates, partial or absent times, calendar display across each event day, and agent create/update flag support.
- Moved mobile settings and account actions to the header’s top-right beside the branding, removing their separate row while preserving the relocated date controls. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/dashboard-mobile-header-compact.png`.
- Moved two-week date navigation alongside mobile calendar member filters and hid the view selector on small screens, while retaining the date range and navigation actions. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/dashboard-mobile-header-compact.png`.
- Reduced the mobile dashboard header to two compact rows by keeping period, settings, and account controls together, with the existing navigation behavior unchanged. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/dashboard-mobile-header-compact.png`.
- Removed the thick background rim around calendar member-filter avatars while retaining the 48px touch target, selected outline, and keyboard-focus indicator. Updated screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/calendar-mobile-day-grouped.png`.
- Made the family calendar responsive to its available width: below 960px, member/week/birthday columns become Day + Events; below 480px, events are grouped under day labels. Wide-screen columns and date controls remain unchanged.
- Added keyboard-accessible, single-member MUI FAB filters for compact calendar layouts, retaining selection across resizing. Shared events appear once, with existing cards and avatars; birthdays and unassigned events remain visible when filtering.
- Added responsive calendar Storybook interaction coverage and updated UI screenshots: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/calendar-mobile-day-grouped.png` and `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/calendar-compact-day-events.png`.
- Displayed ISO week numbers alongside the two-week dashboard calendar.
- Added an agent-tooling guide (`/home/runner/work/family-butler-v2/family-butler-v2/docs/agentic/AGENTIC_TOOLS_GUIDE.md`) documenting how to add new tools and best practices for robust tool development.
- Connected Agent Chat to a new OpenAI-backed Azure Function endpoint (`POST /api/agent/chat`) with provider abstraction under `/api/shared/agent/providers`, authenticated requests, and PDF/image attachment validation.
- Upgraded Agent Chat UI from a visual mock to a working chat flow that sends text plus drag-and-drop/file-picker PDF and image attachments to the backend.
- Added updated Agent Chat attachment-flow screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/agent-chat-openai-attachments.png`.
- Added first agent tool-calling flow so chat can automatically execute `add_contact` for the selected household, with the contact-table schema exposed in tool metadata and birthday fields supported.
- Refactored agent tools into dedicated modules under `/home/runner/work/family-butler-v2/family-butler-v2/api/shared/agent/tools` and added a read tool `get_next_birthday` so agent chat can answer questions like “Who’s birthday is next?” from household contact rows.
- Added a generic read tool `get_contacts` so the agent can fetch household contact rows and answer broader contact-related questions beyond dedicated single-purpose tools.
- Added a dedicated default chat-agent instruction file at `/home/runner/work/family-butler-v2/family-butler-v2/api/shared/agent/instructions/defaultInstruction.js` and wired it into OpenAI requests so the assistant consistently responds in a butler-style tone.
- Added chat-turn history propagation from frontend to backend/provider so follow-up messages keep prior conversational context instead of treating each request as stateless.
- Improved Agent Chat usability: pressing `Enter` now sends the message (use `Shift+Enter` for newline), message list auto-scrolls to the newest entry, and focus returns to the text input for faster follow-up messages.
- Added duplicate-contact detection in `add_contact` and a confirmation flow (`confirmDuplicate`) so similar contacts (same birthday + similar name) require explicit confirmation before being written.
- Added event agent tools `get_events`, `add_event`, and `update_event_details` so chat can search events, preview+confirm additions, and append/update event details while keeping household event types in context.
- Extended event agent tools to include household-member context (tool descriptions + response payloads) so member selection during event add/update flows uses valid household member IDs.
- Hardened event attendee validation to explicitly reject contact IDs in `memberIds`, ensuring event assignments only use household members.
- Hardened `add_event` write flow to ignore non-UUID incoming event ids (for example accidental `"preview"` placeholders) and generate a valid UUID before persistence.
- Fixed `update_event_details` so partial updates preserve existing start/end times when null/empty time values are sent, preventing unintended time loss on non all-day events.
- Simplified event write flow: `add_event` and `update_event_details` now save directly (without mandatory confirmation) and prevent duplicates by skipping writes that match existing events.
- Refreshed active household context when Agent Chat closes so records added by agent tools become visible immediately without a full page refresh.
- Added server-side current-date/time grounding in agent instructions (UTC + timezone context) so relative date phrases like “tomorrow” and “next Wednesday” are resolved against a known current date before tool calls.
- Updated dashboard event details from a read-only form layout to a card-style detail view with icon actions for **edit** and **close**, split into a reusable card view (`/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/features/dashboard/components/EventDetailCard.tsx`) and a dedicated dialog wrapper (`/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/features/dashboard/components/EventDetailDialog.tsx`).
- Added event-type color support (frontend + API mapping + Supabase schema doc) and applied it to the event-detail card corner decoration, including the event-type icon in the corner accent.
- Refined the event-detail card layout to stack date/location rows, move compact time display under date with icon, hide empty location/notes sections, remove duplicate type/repeat text, and switch the corner accent to a band style.
- Added an explicit `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/pages/ProfilePage.tsx` page component so profile routing now maps to a dedicated page module alongside `SettingsPage` and `DashboardPage`, while preserving existing behavior.
- Clarified frontend module boundaries by moving auth UI from `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/components/auth/AuthScreen.tsx` to `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/features/auth/components/AuthScreen.tsx`, so component placement now follows the same feature-first convention as other domains.
- Added an explicit frontend folder placement guide in `/home/runner/work/family-butler-v2/family-butler-v2/CONTRIBUTING.md`.
- Performed a targeted architecture cleanup for member avatar color handling by extracting shared constants/normalization/labels into `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/shared/family/memberAvatarColors.ts`, then reusing it in `App.tsx`, `SettingsPage.tsx`, and `MemberDialog.tsx` to remove duplicate implementations.
- Added Storybook coverage for the settings member dialog via `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/features/settings/components/MemberDialog.stories.tsx`.
- Updated repository architecture/contribution docs (`README.md`, `CONTRIBUTING.md`) to reflect the current structure and expected contribution workflow.
- Refined Agent Chat dark-mode styling so conversation surfaces, typography, and composer input consistently use existing dialog theme tokens, with overflow handling for long message lines.
- Tightened Agent Chat dark-mode visuals to remove white/light fallback surfaces and horizontal overflow, with stronger token-based overrides for message list/composer/bubbles.
- Replaced the MUI X chat integration with a dedicated, split custom Agent Chat widget (`AgentChatDialog`, `AgentChatMessageList`, `AgentChatComposer`) styled to match the Add Event glass dialog language and improve maintainability.
- Implemented a visual-only **Agent Chat** dashboard experience with a dedicated chat floating action button and a modern dialog-sized chat window, extracted into `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/features/agentic/components/AgentChat.tsx`.
- Added updated Agent Chat UI screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/dashboard-agent-chat-fullscreen.png`.
- Added agentic feature architecture documentation as a separate documentation set under `/home/runner/work/family-butler-v2/family-butler-v2/docs/agentic`, covering:
  - chat architecture (text + PDF/image uploads),
  - MCP server architecture and tool boundaries,
  - infrastructure/runtime setup guidance for Azure Static Web Apps + Azure Functions,
  - and a framework recommendation note evaluating `eve.dev`.
- Grouped Settings workspace grids into four tabs (**Members**, **Contacts**, **Events**, **Calendar**) using MUI `Tabs`, and right-aligned every grid Actions column in the last table column for consistent controls.
- Added household **Day configuration** support for special days (`School off`, `Bank holiday`, `Bridge day`) with Supabase-backed persistence, settings management UI, and dashboard day-column decorations for single-day corner markers and multi-day bands.
- Updated day-configuration visuals so multi-day periods now render per-day corner markers (instead of bands), with category-specific colors for `school_off`, `bank_holiday`, and `bridge_day`.
- Added day-configuration UI reference image URL: `https://github.com/user-attachments/assets/bfb620bf-9a81-4074-9db1-86f6bed77451`.
- Improved dark-mode picker contrast in the event dialog: MobileTimePicker text/icons now render with light foreground, and the date picker indicator icon is styled to remain light/visible in dark mode.
- Switched event start/end inputs to MUI X `MobileTimePicker` with 24-hour display (`ampm={false}`), minute-only views, and 5-minute steps to align with common European time entry.
- Optimized dashboard calendar event cards: extracted a dedicated card component, expanded cards to full column width, added AvatarGroup display for assigned members, and enabled click-through to event view details with transition into edit mode.
- Added event card/view flow UI reference image URL: `https://github.com/user-attachments/assets/a8556876-a8e4-4aa3-bfb0-1bb7f6d414e9`.
- Implemented dashboard event creation with a dedicated add-event dialog (`+ Event`) including member avatar multi-select, date picker, all-day vs. begin/end time, configurable event type, repeat rule (RRULE string), location, and notes.
- Added household settings management for configurable event types via a dedicated dialog and table section.
- Persisted household-scoped `event_types` and `events` through `/api/households/{householdId}` read/write flow with ownership validation and household cascade semantics.
- Updated Supabase schema documentation with `event_types` and `events` table creation/alter guidance.
- Added event creation UI reference image URL for issue alignment: `https://github.com/user-attachments/assets/a8556876-a8e4-4aa3-bfb0-1bb7f6d414e9`.
- Refactored frontend structure for scale: extracted `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/pages/DashboardPage.tsx` and `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/pages/SettingsPage.tsx` so `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/App.tsx` now focuses on app-level setup and route composition.
- Reorganized UI modules into clear conventions: shared primitives in `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/shared/ui`, feature-specific settings dialogs in `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/features/settings/components`, and shared app types in `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/features/app/types.ts`.
- Added Storybook configuration under `/home/runner/work/family-butler-v2/family-butler-v2/frontend/.storybook` with frontend scripts (`storybook`, `build-storybook`) and shared component stories for `AvatarContextMenu` and glass form primitives.
- Added updated Storybook screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/storybook-avatar-context-menu.png`.
- Implemented Supabase email/password authentication in the frontend with session bootstrapping, login/register screens, and sign-out support.
- Added a dedicated split auth layout component with glassmorphism styling and a teaser panel, reusing existing dialog field styling tokens/components.
- Updated the dashboard header to show the logged-in user avatar badge (initials) with sign-out action instead of a login entry point.
- Updated Supabase auth environment setup docs (`/home/runner/work/family-butler-v2/family-butler-v2/frontend/.env.example`, `/home/runner/work/family-butler-v2/family-butler-v2/README.md`, `/home/runner/work/family-butler-v2/family-butler-v2/docs/SUPABASE.md`).
- Added auth UI reference image URL for issue alignment: `https://github.com/user-attachments/assets/a37f8281-eace-43de-8611-258b5928fd0a`.
- Added runtime auth-config fallback (`GET /api/auth-config`) so deployed frontend auth can initialize from Azure app settings when build-time `VITE_*` values are not embedded.
- Replaced Household Setting with a first-class Households workspace section, including household creation, selected-state badge, and one-click household switching.
- Updated household creation to use a dedicated dialog consistent with the member/contact create flows.
- Added active household context loading/retry behavior so household members and contact lists reload when switching households.
- Added household API workspace endpoints for listing and creating households: `GET /api/households` and `POST /api/households`.
- Hardened household-scoped writes by rejecting member/contact IDs that are not already part of the active household.
- Added updated Households settings screenshot: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/households-workspace-selector.png`.
- Built the Settings screen with three sections: Household Setting, Household Members, and Contact List.
- Added shared family/contact models in `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/types/family.ts`, including ordered members and optional contact birth year support.
- Settings household name now saves via an explicit **Save** button and is reflected in the Dashboard header title.
- Added updated Settings screenshots:
  - Desktop: `/home/runner/work/family-butler-v2/family-butler-v2/docs/assets/03-settings.png`
  - Mobile: `/home/runner/work/family-butler-v2/family-butler-v2/docs/assets/09-settings-mobile.png`
- Added guidance to agent instructions to include a screenshot after UI changes in the PR comment.
- Added guidance to record UI screenshot-related updates in the changelog.
- Updated the dashboard day column to use abbreviated month labels (for example `21. Sept.`) with a smaller, non-wrapping date font.
- Added an updated dashboard screenshot at `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/dashboard-day-column-month-abbrev.png`.
- Refined the member creation dialog with reusable MUI + Emotion glassmorphism components and added an updated screenshot at `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/member-dialog-mui-glass.png`.
- Unified the member and contact dialogs under shared MUI + Emotion glass form styles with light/dark-aware tokens for consistent appearance.
- Added updated settings dialog screenshots for both modes:
  - Dark: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/settings-contact-dialog-dark-glass.png`
  - Light: `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/settings-contact-dialog-light-glass.png`
- Refined dialog visual hierarchy by removing extra inner frames and aligning floating labels with outlined field borders; added screenshot `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/member-dialog-clean-border-labels.png`.
- Replaced the member avatar color dropdown with a single free-choice color input; member color presets, the extra hex input, and members-list color column were removed. Updated screenshot: `docs/screenshots/member-dialog-color-picker.png`.
- Migrated member avatar color persistence from semantic names to real color values (hex/rgb-friendly strings) with legacy value normalization, and added screenshot `/home/runner/work/family-butler-v2/family-butler-v2/docs/screenshots/member-dialog-hex-color-storage.png`.
- Migrated API database access from Prisma/Azure SQL to a provider-based Supabase implementation under `/home/runner/work/family-butler-v2/family-butler-v2/api/shared/db`.
- Updated `/api/households`, `/api/tasks`, and `/api/health?checks=1` to use Supabase-backed persistence and connectivity checks.
- Removed Azure SQL Data API Builder and Prisma artifacts (`/home/runner/work/family-butler-v2/family-butler-v2/swa-db-connections`, `/home/runner/work/family-butler-v2/family-butler-v2/prisma`, and old Prisma deployment workflow).
- Added Supabase migration/cutover guide at `/home/runner/work/family-butler-v2/family-butler-v2/docs/SUPABASE.md`.
- Added a dashboard avatar context menu for logged-in users with a larger profile header (avatar + email), direct links to **My profile** and **My households**, and a logout action.
- Split account management into two clear pages and flow:
  - **Profile** page for personal details and household list/selection/creation
  - **Settings** page for selected-household data only (members and contacts)
- Extracted the avatar context menu into `/home/runner/work/family-butler-v2/family-butler-v2/frontend/src/components/AvatarContextMenu.tsx` and increased menu backdrop blur to better match the glass header feel.
- Tuned avatar menu glass styling for a more visible blur effect by using a more transparent menu surface plus stronger `saturate + blur` backdrop filtering.
- Added avatar menu visualization reference for issue alignment: `https://github.com/user-attachments/assets/a68ea3ad-d064-4f7e-a47d-742c973d40ba`.
