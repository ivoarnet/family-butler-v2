import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Box, CircularProgress, DialogTitle, IconButton, MenuItem, Stack, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";
import { AvatarContextMenu } from "../shared/ui/AvatarContextMenu";
import { DialogActionsBar, DialogContentPanel, FormField, GlassDialog, GradientButton, SecondaryButton } from "../shared/ui/GlassFormDialog";
import { DateField } from "../shared/ui/PickerFields";
import type { FamilyMember } from "../types/family";
import { createStudyPlannerClient } from "../features/study-planner/client";
import type { StudyTest, StudyTestFields } from "../features/study-planner/types";

interface StudyPlannerPageProps {
  householdId: string;
  householdName: string;
  accessToken: string;
  members: FamilyMember[];
  currentUserLabel: string;
  currentUserEmail: string;
  currentUserInitials: string;
  currentUserAvatarUrl: string | null;
  onOpenAccountSection: (section: "profile" | "households") => void;
  onSignOut: () => Promise<void>;
  moduleNavigation?: ReactNode;
}

interface Editor {
  id: string;
  test?: StudyTest;
  memberId: string;
  title: string;
  subject: string;
  testDate: string;
  objectives: string;
}

const displayDate = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day)));
};
const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Please try again.";

export function StudyPlannerPage(props: StudyPlannerPageProps) {
  return <StudyPlannerSession key={`${props.householdId}:${props.accessToken}`} {...props} />;
}

function StudyPlannerSession({ householdId, householdName, accessToken, members, moduleNavigation,
  currentUserLabel, currentUserEmail, currentUserInitials, currentUserAvatarUrl, onOpenAccountSection, onSignOut }: StudyPlannerPageProps) {
  const [tests, setTests] = useState<StudyTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<StudyTest | null>(null);
  const [printTest, setPrintTest] = useState<StudyTest | null>(null);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const client = useRef<ReturnType<typeof createStudyPlannerClient> | null>(null);
  const avatarRef = useRef<HTMLDivElement>(null);
  const children = members.filter((member) => member.isChild);

  const refresh = useCallback(async () => {
    const active = controller.current;
    const api = client.current;
    if (!active || !api) return;
    const result = await api.read();
    if (active.signal.aborted) return;
    setTests(result.tests);
    setEditor((current) => {
      if (!current?.test) return current;
      const test = result.tests.find((item) => item.id === current.test?.id);
      return test ? { ...current, test } : null;
    });
    setDeleting((current) => current ? result.tests.find((item) => item.id === current.id) ?? null : null);
  }, []);

  const reload = useCallback(async () => {
    const active = controller.current;
    if (!active) return;
    setLoading(true);
    setError(null);
    try {
      await refresh();
      if (!active.signal.aborted) setNeedsRefresh(false);
    } catch (failure) {
      if (!active.signal.aborted) { setError(errorMessage(failure)); setNeedsRefresh(true); }
    } finally {
      if (!active.signal.aborted) setLoading(false);
    }
  }, [refresh]);

  useEffect(() => {
    const active = new AbortController();
    controller.current = active;
    client.current = createStudyPlannerClient(householdId, accessToken, active.signal);
    void reload();
    return () => active.abort();
  }, [householdId, accessToken, reload]);

  useEffect(() => {
    if (!avatarOpen) return;
    const outside = (event: globalThis.PointerEvent) => { if (!avatarRef.current?.contains(event.target as Node)) setAvatarOpen(false); };
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") setAvatarOpen(false); };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", escape); };
  }, [avatarOpen]);

  const mutate = async (action: (api: ReturnType<typeof createStudyPlannerClient>) => Promise<unknown>) => {
    const api = client.current;
    const active = controller.current;
    if (!api || !active || busy || needsRefresh) return;
    setBusy(true);
    setError(null);
    setEditorError(null);
    let accepted = false;
    try {
      await action(api);
      if (active.signal.aborted) return;
      accepted = true;
      await refresh();
      if (active.signal.aborted) return;
      setEditor(null);
      setDeleting(null);
      setNeedsRefresh(false);
    } catch (failure) {
      if (active.signal.aborted) return;
      if (accepted) {
        setNeedsRefresh(true);
        setError("Changes were saved, but the study planner could not refresh. Reload before making more changes.");
        setEditor(null);
        setDeleting(null);
        return;
      }
      let message = errorMessage(failure);
      if (failure instanceof Error && "status" in failure && failure.status === 409) {
        message = `${message} The list was refreshed; review your changes before retrying.`;
        try { await refresh(); setNeedsRefresh(false); }
        catch { message = `${message} Reload before retrying.`; setNeedsRefresh(true); }
      }
      setError(message);
      setEditorError(message);
    } finally {
      if (!active.signal.aborted) setBusy(false);
    }
  };

  const openEditor = (test?: StudyTest) => {
    setEditorError(null);
    setEditor(test ? {
      id: test.id, test, memberId: test.memberId ?? children[0]?.id ?? "",
      title: test.title, subject: test.subject, testDate: test.testDate ?? "",
      objectives: test.objectives.join("\n"),
    } : { id: crypto.randomUUID(), memberId: children[0]?.id ?? "", title: "", subject: "", testDate: "", objectives: "" });
  };
  const change = (fields: Partial<Editor>) => setEditor((current) => current ? { ...current, ...fields } : null);
  const save = () => {
    if (!editor) return;
    const title = editor.title.trim();
    const memberId = editor.memberId.trim();
    const subject = editor.subject.trim();
    const objectives = editor.objectives.split("\n").map((objective) => objective.trim()).filter(Boolean);
    if (!title || title.length > 160) return setEditorError("Enter a test name (up to 160 characters).");
    if (!children.some((child) => child.id === memberId)) return setEditorError("Select a child for this study test.");
    if (!subject || subject.length > 80) return setEditorError("Enter a subject (up to 80 characters).");
    if (!objectives.length || objectives.length > 30 || objectives.some((objective) => objective.length > 300)) {
      return setEditorError("Enter 1 to 30 learning objectives, each up to 300 characters.");
    }
    const fields: StudyTestFields = { memberId, title, subject, testDate: editor.testDate || null, objectives };
    void mutate((api) => editor.test ? api.edit(editor.test, fields) : api.create(editor.id, fields));
  };
  const disabled = loading || busy || needsRefresh;
  const unavailableMemberTests = tests.filter((test) =>
    test.memberId && !members.some((member) => member.id === test.memberId));
  const groupedTests = [
    ...members.flatMap((member) => {
      const assigned = tests.filter((test) => test.memberId === member.id);
      return assigned.length ? [{ key: member.id, title: member.firstName, tests: assigned }] : [];
    }),
    ...(tests.some((test) => !test.memberId)
      ? [{ key: "all-children", title: "All children", tests: tests.filter((test) => !test.memberId) }]
      : []),
    ...(unavailableMemberTests.length
      ? [{
        key: "member-unavailable",
        title: "Member unavailable",
        tests: unavailableMemberTests,
      }]
      : []),
  ];

  return <div className="dashboard-page settings-page tasks-page study-planner-page">
    <header className="dashboard-header grocery-header" role="banner">
      <div className="header-branding">{moduleNavigation}<div><h1>Study Planner</h1><p>{householdName}</p></div></div>
      <div className="header-meta">
        <div className="avatar-menu-wrapper" ref={avatarRef}>
          <button type="button" className="icon-button user-avatar-button" aria-label={`${currentUserLabel} · Open account menu`}
            aria-haspopup="menu" aria-expanded={avatarOpen} onClick={() => setAvatarOpen((value) => !value)}>
            {currentUserAvatarUrl ? <img src={currentUserAvatarUrl} alt="" /> : currentUserInitials}
          </button>
          {avatarOpen && <AvatarContextMenu currentUserLabel={currentUserLabel} currentUserEmail={currentUserEmail}
            currentUserInitials={currentUserInitials} currentUserAvatarUrl={currentUserAvatarUrl}
            onProfileClick={() => { setAvatarOpen(false); onOpenAccountSection("profile"); }}
            onHouseholdsClick={() => { setAvatarOpen(false); onOpenAccountSection("households"); }}
            onLogoutClick={() => { setAvatarOpen(false); void onSignOut(); }} />}
        </div>
      </div>
    </header>
    <Box component="main" className="settings-main" sx={{ minWidth: 0, gap: 2 }}>
      {error && <Alert severity="error" action={<SecondaryButton disabled={loading || busy} onClick={() => void reload()}>Reload planner</SecondaryButton>}>{error}</Alert>}
      {loading && <Stack direction="row" role="status" sx={{ gap: 1, alignItems: "center" }}><CircularProgress size={22} />Loading study tests…</Stack>}
      {busy && <Typography role="status">Saving study test…</Typography>}
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Box><Typography component="h2" variant="h5">Tests and learning objectives</Typography>
          <Typography variant="body2" sx={{ color: "var(--text-secondary)" }}>Prepare objective slips now; add the test date when it is announced.</Typography></Box>
        <GradientButton disabled={disabled || !children.length} onClick={() => openEditor()} startIcon={<AddIcon />}>Add test</GradientButton>
      </Stack>
      {!children.length && <Alert severity="info">Mark children in Settings → Members to prepare individual objective slips.</Alert>}
      {!loading && !tests.length && <Box className="settings-card"><Typography>No study tests yet. Add a test and its learning objectives to get started.</Typography></Box>}
      <Box className="study-planner-columns">
        {groupedTests.map((group) => <Box component="section" className="study-planner-member-column"
          key={group.key} aria-label={`${group.title} study tests`}>
          <Typography component="h3" variant="h6" className="study-planner-member-title">{group.title}</Typography>
          {group.tests.map((test) => <Box component="article" className="settings-card" key={test.id} aria-label={test.title} sx={{ minWidth: 0 }}>
            <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", gap: 1.5 }}>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{test.title}</Typography>
                <Typography sx={{ color: "var(--text-secondary)" }}>
                  {test.subject} · {test.testDate ? `Test date: ${displayDate(test.testDate)}` : "Test date not announced"}
                </Typography>
                <Typography component="h5" sx={{ mt: 1.5, fontWeight: 700 }}>Learning objectives</Typography>
                <Box component="ul" sx={{ mt: 0.5, mb: 0, pl: 2.5 }}>
                  {test.objectives.map((objective, index) => <li key={`${index}:${objective}`}><Typography component="span">{objective}</Typography></li>)}
                </Box>
              </Box>
              <Stack className="icon-actions" direction="row" sx={{ alignItems: "flex-start", flexWrap: "wrap" }}>
                {!test.testDate && <SecondaryButton disabled={disabled} onClick={() => openEditor(test)}>Announce test date</SecondaryButton>}
                <SecondaryButton disabled={disabled || !children.length
                  || (!!test.memberId && !children.some((child) => child.id === test.memberId))}
                  startIcon={<PrintOutlinedIcon />} onClick={() => setPrintTest(test)}>Prepare slips</SecondaryButton>
                <IconButton aria-label={`Edit ${test.title}`} disabled={disabled} onClick={() => openEditor(test)}><EditOutlinedIcon /></IconButton>
                <IconButton aria-label={`Delete ${test.title}`} disabled={disabled} onClick={() => setDeleting(test)}><DeleteOutlineIcon /></IconButton>
              </Stack>
            </Stack>
          </Box>)}
        </Box>)}
      </Box>
      {printTest && <Box component="section" className="study-planner-print-sheet settings-card" aria-label="Objective slips">
        <Stack className="study-planner-print-controls" direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}>
          <Typography component="h2" variant="h5">Print objective slips</Typography>
          <Stack direction="row" sx={{ gap: 1 }}>
            <SecondaryButton onClick={() => setPrintTest(null)}>Close preview</SecondaryButton>
            <GradientButton startIcon={<PrintOutlinedIcon />} onClick={() => window.print()}>Print slips</GradientButton>
          </Stack>
        </Stack>
        <Typography className="study-planner-print-controls" sx={{ mb: 2 }}>
          {printTest.subject} · {printTest.title} · {printTest.testDate ? displayDate(printTest.testDate) : "Test date to be announced"}
        </Typography>
        {children.filter((child) => !printTest.memberId || child.id === printTest.memberId).map((child) => <Box component="article" className="study-planner-slip" key={child.id}
          aria-label={`Learning objectives for ${child.firstName}`} sx={{
          border: "1px solid var(--border)", borderRadius: 2, p: 3, mb: 2, bgcolor: "#fff", color: "#171717",
        }}>
          <Typography component="h2" variant="h5" sx={{ color: "#171717" }}>Learning objectives</Typography>
          <Typography sx={{ color: "#333", mt: 1 }}>{printTest.subject} · {printTest.title}</Typography>
          <Typography sx={{ color: "#333", mt: 0.5 }}>For: <strong>{child.firstName}</strong></Typography>
          <Typography sx={{ color: "#333", mt: 0.5 }}>
            Test date: <strong>{printTest.testDate ? displayDate(printTest.testDate) : "To be announced"}</strong>
          </Typography>
          <Box component="ul" sx={{ mt: 2, pl: 3 }}>
            {printTest.objectives.map((objective, index) => <li key={`${index}:${objective}`}><Typography component="span" sx={{ color: "#171717" }}>{objective}</Typography></li>)}
          </Box>
        </Box>)}
      </Box>}
    </Box>
    <GlassDialog open={!!editor} onClose={() => { if (!busy) setEditor(null); }} aria-labelledby="study-test-editor-title" maxWidth="sm" fullWidth>
      <Box component="form" onSubmit={(event) => { event.preventDefault(); save(); }} noValidate>
        <DialogTitle id="study-test-editor-title">{editor?.test ? "Edit study test" : "Add study test"}</DialogTitle>
        <DialogContentPanel>
          {editorError && <Alert severity="error">{editorError}</Alert>}
          <FormField autoFocus label="Test name" value={editor?.title ?? ""} required disabled={busy}
            onChange={(event) => change({ title: event.target.value })} />
          <FormField select label="Family member" value={editor?.memberId ?? ""} required disabled={busy || !children.length}
            onChange={(event) => change({ memberId: event.target.value, subject: "" })}>
            {children.map((child) => <MenuItem key={child.id} value={child.id}>{child.firstName}</MenuItem>)}
          </FormField>
          <FormField select label="Subject" value={editor?.subject ?? ""} required disabled={busy || !(children.find((child) => child.id === editor?.memberId)?.schoolSubjects?.length)}
            helperText={children.find((child) => child.id === editor?.memberId)?.schoolSubjects?.length
              ? "Choose a subject configured for this child in Settings → Members."
              : "Add school subjects for this child in Settings → Members."}
            onChange={(event) => change({ subject: event.target.value })}>
            {[...new Set([
              ...(children.find((child) => child.id === editor?.memberId)?.schoolSubjects ?? []),
              ...(editor?.test && editor.subject
                && (!editor.test.memberId || editor.test.memberId === editor.memberId) ? [editor.subject] : []),
            ])].map((subject) => <MenuItem key={subject} value={subject}>{subject}</MenuItem>)}
          </FormField>
          <DateField label="Test date (optional until announced)" value={editor?.testDate ?? ""} disabled={busy}
            onChange={(value) => change({ testDate: value })} />
          <FormField label="Learning objectives (one per line)" value={editor?.objectives ?? ""} required multiline minRows={5}
            helperText="These objectives appear on each child's individual slip." disabled={busy}
            onChange={(event) => change({ objectives: event.target.value })} />
        </DialogContentPanel>
        <DialogActionsBar>
          <SecondaryButton disabled={busy} onClick={() => setEditor(null)}>Cancel</SecondaryButton>
          <GradientButton type="submit" disabled={disabled}>Save test</GradientButton>
        </DialogActionsBar>
      </Box>
    </GlassDialog>
    <GlassDialog open={!!deleting} onClose={() => { if (!busy) setDeleting(null); }} aria-labelledby="study-test-delete-title" maxWidth="xs">
      <DialogTitle id="study-test-delete-title">Delete study test?</DialogTitle>
      <DialogContentPanel><Typography>Delete “{deleting?.title}” and its learning objectives?</Typography></DialogContentPanel>
      <DialogActionsBar>
        <SecondaryButton disabled={busy} onClick={() => setDeleting(null)}>Cancel</SecondaryButton>
        <GradientButton disabled={disabled} startIcon={<DeleteOutlineIcon />} onClick={() => {
          if (deleting) void mutate((api) => api.remove(deleting));
        }}>Delete test</GradientButton>
      </DialogActionsBar>
    </GlassDialog>
  </div>;
}
