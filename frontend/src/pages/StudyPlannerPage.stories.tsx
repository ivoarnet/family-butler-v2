import { fn, expect, userEvent, waitFor, within } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ModuleNavigation } from "../features/app/components/ModuleNavigation";
import type { FamilyMember } from "../types/family";
import { StudyPlannerPage } from "./StudyPlannerPage";

const members: FamilyMember[] = [
  { id: "alex", firstName: "Alex", isChild: true, schoolSubjects: ["Math", "MNG"], avatarColor: "#3b82f6", visibleInCalendar: true, order: 0 },
  { id: "sam", firstName: "Sam", isChild: true, schoolSubjects: ["English"], avatarColor: "#f97316", visibleInCalendar: true, order: 1 },
  { id: "parent", firstName: "Parent", isChild: false, avatarColor: "#10b981", visibleInCalendar: true, order: 2 },
];

function installMock() {
  const originalFetch = window.fetch;
  const originalPrint = window.print;
  const print = fn();
  window.print = print;
  let tests: Array<Record<string, unknown>> = [];
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, window.location.origin);
    if (!url.pathname.endsWith("/study-planner")) return originalFetch(input, init);
    const response = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    const method = init?.method ?? "GET";
    if (method === "GET") return response({ tests });
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    if (method === "POST") tests = [...tests, { ...body, householdId: "demo", revision: 0, createdAt: "2026-11-30T00:00:00Z" }];
    if (method === "PUT") tests = tests.map((test) => test.id === body.id
      ? { ...test, ...body, revision: Number(test.revision) + 1 } : test);
    if (method === "DELETE") tests = tests.filter((test) => test.id !== body.id);
    return response({ ok: true, id: body.id });
  };
  return () => { window.fetch = originalFetch; window.print = originalPrint; };
}

function StudyPlannerStory() {
  return <div className="app-shell">
    <StudyPlannerPage householdId="demo" householdName="The Riverstone household" accessToken="storybook-session"
      members={members} currentUserLabel="Alex Riverstone" currentUserEmail="alex@example.com"
      currentUserInitials="AR" currentUserAvatarUrl={null} onOpenAccountSection={fn()}
      onSignOut={async () => undefined}
      moduleNavigation={<ModuleNavigation activeId="study-planner" onNavigate={fn()} />} />
  </div>;
}

const meta: Meta<typeof StudyPlannerStory> = {
  title: "Study Planner/Tests and objective slips",
  component: StudyPlannerStory,
  parameters: { layout: "fullscreen" },
  beforeEach: () => installMock(),
};
export default meta;
type Story = StoryObj<typeof StudyPlannerStory>;

export const CreateAnnounceAndPrint: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText("No study tests yet. Add a test and its learning objectives to get started.");
    await userEvent.click(canvas.getByRole("button", { name: "Add test" }));
    const page = within(canvasElement.ownerDocument.body);
    const dialog = within(await page.findByRole("dialog", { name: "Add study test" }));
    await userEvent.type(dialog.getByRole("textbox", { name: "Test name" }), "Fractions quiz");
    await userEvent.click(dialog.getByRole("combobox", { name: "Family member" }));
    await userEvent.click(await page.findByRole("option", { name: "Alex" }));
    await userEvent.click(dialog.getByRole("combobox", { name: "Subject" }));
    await userEvent.click(await page.findByRole("option", { name: "Math" }));
    await userEvent.type(dialog.getByRole("textbox", { name: "Learning objectives (one per line)" }),
      "Compare fractions\nAdd fractions");
    await userEvent.click(dialog.getByRole("button", { name: "Save test" }));
    const testCard = await canvas.findByRole("article", { name: /Fractions quiz/ });
    await expect(testCard).toHaveTextContent("Test date not announced");
    await expect(testCard).toHaveTextContent("Compare fractions");
    const root = canvasElement.ownerDocument.documentElement;
    const previousTheme = root.getAttribute("data-theme");
    root.setAttribute("data-theme", "dark");
    const editAction = within(testCard).getByRole("button", { name: "Edit Fractions quiz" });
    const deleteAction = within(testCard).getByRole("button", { name: "Delete Fractions quiz" });
    for (const action of [editAction, deleteAction]) {
      await expect(getComputedStyle(action).color).toBe("rgb(243, 245, 255)");
      await expect(getComputedStyle(action.querySelector("svg")!).color).toBe("rgb(243, 245, 255)");
    }
    if (previousTheme === null) root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", previousTheme);

    await userEvent.click(within(testCard).getByRole("button", { name: "Announce test date" }));
    const edit = within(await page.findByRole("dialog", { name: "Edit study test" }));
    const dateField = within(edit.getByRole("group", { name: "Test date (optional until announced)" }));
    await userEvent.click(dateField.getByRole("spinbutton", { name: "Day" }));
    await userEvent.keyboard("15");
    await userEvent.click(dateField.getByRole("spinbutton", { name: "Month" }));
    await userEvent.keyboard("12");
    await userEvent.click(dateField.getByRole("spinbutton", { name: "Year" }));
    await userEvent.keyboard("2026");
    await userEvent.tab();
    await userEvent.click(edit.getByRole("button", { name: "Save test" }));
    await waitFor(() => expect(page.queryByRole("dialog", { name: "Edit study test" })).toBeNull());
    await waitFor(() => expect(testCard).toHaveTextContent(/Test date: December 15, 2026/));

    const announcedCard = await canvas.findByRole("article", { name: "Fractions quiz" });
    await userEvent.click(within(announcedCard).getByRole("button", { name: "Prepare slips" }));
    const slips = within(canvas.getByRole("region", { name: "Objective slips" }));
    await expect(slips.getByRole("article", { name: "Learning objectives for Alex" })).toHaveTextContent("For: Alex");
    await expect(slips.queryByRole("article", { name: "Learning objectives for Sam" })).toBeNull();
    await expect(slips.queryByRole("article", { name: "Learning objectives for Parent" })).toBeNull();
    await userEvent.click(slips.getByRole("button", { name: "Close preview" }));

    await userEvent.click(canvas.getByRole("button", { name: "Add test" }));
    const secondDialog = within(await page.findByRole("dialog", { name: "Add study test" }));
    await userEvent.type(secondDialog.getByRole("textbox", { name: "Test name" }), "Reading quiz");
    await userEvent.click(secondDialog.getByRole("combobox", { name: "Family member" }));
    await userEvent.click(await page.findByRole("option", { name: "Sam" }));
    await userEvent.click(secondDialog.getByRole("combobox", { name: "Subject" }));
    await userEvent.click(await page.findByRole("option", { name: "English" }));
    await userEvent.type(secondDialog.getByRole("textbox", { name: "Learning objectives (one per line)" }), "Read a short story");
    await userEvent.click(secondDialog.getByRole("button", { name: "Save test" }));

    const columns = canvasElement.querySelector(".study-planner-columns") as HTMLElement;
    const alexColumn = columns.querySelector('[aria-label="Alex study tests"]') as HTMLElement;
    const samColumn = columns.querySelector('[aria-label="Sam study tests"]') as HTMLElement;
    await expect(alexColumn).toContainElement(alexColumn.querySelector('[aria-label="Fractions quiz"]'));
    await expect(samColumn).toContainElement(samColumn.querySelector('[aria-label="Reading quiz"]'));
    await expect(samColumn.getBoundingClientRect().left).toBeGreaterThan(alexColumn.getBoundingClientRect().left);
    await expect(samColumn.getBoundingClientRect().top).toBe(alexColumn.getBoundingClientRect().top);
    await userEvent.click(alexColumn.querySelector("button")!);
    await userEvent.click(canvasElement.querySelector(".study-planner-print-sheet button:last-child")!);
    await expect(window.print).toHaveBeenCalledOnce();
  },
};
