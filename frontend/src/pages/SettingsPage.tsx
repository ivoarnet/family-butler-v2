import { FormEvent, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import HomeIcon from "@mui/icons-material/Home";
import LightModeIcon from "@mui/icons-material/LightMode";
import { Tab, Tabs } from "@mui/material";
import { ContactDialog } from "../features/settings/components/ContactDialog";
import { DayConfigurationDialog, DayConfigurationDialogFormState } from "../features/settings/components/DayConfigurationDialog";
import { EventTypeDialog, EventTypeDialogFormState } from "../features/settings/components/EventTypeDialog";
import { HouseholdDialog } from "../features/settings/components/HouseholdDialog";
import { MemberDialog } from "../features/settings/components/MemberDialog";
import { ChildcareSettings, type ChildcareRequest } from "../features/settings/components/ChildcareSettings";
import { ParentingTimeSettings } from "../features/settings/components/ParentingTimeSettings";
import { SharedLinksSettings } from "../features/settings/components/SharedLinksSettings";
import { DEFAULT_MEMBER_COLOR, MEMBER_COLORS, normalizeMemberColor } from "../shared/family/memberAvatarColors";
import { DAY_CONFIGURATION_OPTIONS } from "../shared/calendar/dayConfigurations";
import { Contact, DayConfigurationCategory, EventType, FamilyMember, MemberAvatarColor } from "../types/family";
import { ContactFormState, HouseholdData, HouseholdSummary, MemberFormState, SettingsSection, ThemeMode } from "../features/app/types";


type SettingsWorkspaceTab = "members" | "contacts" | "events" | "calendar" | "childcare" | "parenting-time" | "shared-links";
const DEFAULT_EVENT_TYPE_COLOR = "#7f8bff";
const getDayConfigurationLabel = (category: DayConfigurationCategory): string =>
  DAY_CONFIGURATION_OPTIONS.find((option) => option.value === category)?.label ?? category;

const formatContactBirthday = (contact: Contact): string => {
  if (!contact.birthDay || !contact.birthMonth) {
    return "—";
  }
  if (contact.birthYear) {
    return `${contact.birthDay}.${contact.birthMonth}.${contact.birthYear}`;
  }
  return `${contact.birthDay}.${contact.birthMonth}.`;
};

const buildMemberFormState = (member?: FamilyMember): MemberFormState => ({
  firstName: member?.firstName ?? "",
  role: member?.role ?? "",
  isChild: member?.isChild === true,
  hatchParentingAway: member?.hatchParentingAway === true,
  schoolBuilding: member?.schoolBuilding ?? "",
  schoolClass: member?.schoolClass ?? "",
  schoolRoom: member?.schoolRoom ?? "",
  schoolSubjects: (member?.schoolSubjects ?? []).join("\n"),
  avatarColor: member?.avatarColor ? normalizeMemberColor(member.avatarColor) : DEFAULT_MEMBER_COLOR,
  visibleInCalendar: member?.visibleInCalendar ?? true,
});

const buildContactFormState = (contact?: Contact): ContactFormState => ({
  firstName: contact?.firstName ?? "",
  lastName: contact?.lastName ?? "",
  birthDay: contact?.birthDay ? String(contact.birthDay) : "",
  birthMonth: contact?.birthMonth ? String(contact.birthMonth) : "",
  birthYear: contact?.birthYear ? String(contact.birthYear) : "",
  email: contact?.email ?? "",
  mobilePhone: contact?.mobilePhone ?? "",
});

const buildEventTypeFormState = (eventType?: EventType): EventTypeDialogFormState => ({
  name: eventType?.name ?? "",
  icon: eventType?.icon ?? "",
  color: eventType?.color ?? DEFAULT_EVENT_TYPE_COLOR,
});

const buildDayConfigurationFormState = (): DayConfigurationDialogFormState => ({
  category: "school_off",
  startDate: "",
  endDate: "",
  label: "",
});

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
      schoolSubjects: member.schoolSubjects ?? [],
      avatarColor: normalizeMemberColor(member.avatarColor),
    }));

const getBestAvailableColor = (members: FamilyMember[]): MemberAvatarColor => {
  for (const color of MEMBER_COLORS) {
    if (!members.some((member) => member.avatarColor === color)) {
      return color;
    }
  }
  return DEFAULT_MEMBER_COLOR;
};

export function SettingsPage({
  mode,
  households,
  activeHouseholdId,
  onSwitchHousehold,
  onCreateHousehold,
  onUpdateHousehold,
  isContextLoading,
  isCreatingHousehold,
  householdData,
  setHouseholdData,
  contextError,
  onRetryContextAction,
  onGoHome,
  initialSection,
  currentUserEmail,
  initialProfileFirstName,
  initialProfileLastName,
  isProfileSaving,
  onSaveProfile,
  theme,
  setTheme,
  childcareRequest,
  moduleNavigation,
}: {
  mode: "profile" | "settings";
  households: HouseholdSummary[];
  activeHouseholdId: string | null;
  onSwitchHousehold: (householdId: string) => void;
  onCreateHousehold: (householdName: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateHousehold: (householdId: string, householdName: string) => Promise<{ ok: boolean; error?: string }>;
  isContextLoading: boolean;
  isCreatingHousehold: boolean;
  householdData: HouseholdData;
  setHouseholdData: Dispatch<SetStateAction<HouseholdData>>;
  contextError: string | null;
  onRetryContextAction: () => void;
  onGoHome: () => void;
  initialSection: SettingsSection;
  currentUserEmail: string;
  initialProfileFirstName: string;
  initialProfileLastName: string;
  isProfileSaving: boolean;
  onSaveProfile: (firstName: string, lastName: string) => Promise<{ ok: boolean; error?: string }>;
  theme: ThemeMode;
  setTheme: Dispatch<SetStateAction<ThemeMode>>;
  childcareRequest?: ChildcareRequest;
  moduleNavigation?: ReactNode;
}) {
  const [settingsSection, setSettingsSection] = useState<SettingsSection>(initialSection);
  const [newHouseholdName, setNewHouseholdName] = useState("");
  const [createHouseholdSubmitted, setCreateHouseholdSubmitted] = useState(false);
  const [createHouseholdError, setCreateHouseholdError] = useState<string | null>(null);
  const [householdModalOpen, setHouseholdModalOpen] = useState(false);
  const [editingHouseholdId, setEditingHouseholdId] = useState<string | null>(null);
  const [memberFormState, setMemberFormState] = useState<MemberFormState>(buildMemberFormState);
  const [contactFormState, setContactFormState] = useState<ContactFormState>(buildContactFormState);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberFormSubmitted, setMemberFormSubmitted] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactFormSubmitted, setContactFormSubmitted] = useState(false);
  const [eventTypeModalOpen, setEventTypeModalOpen] = useState(false);
  const [editingEventTypeId, setEditingEventTypeId] = useState<string | null>(null);
  const [eventTypeFormState, setEventTypeFormState] = useState<EventTypeDialogFormState>(buildEventTypeFormState);
  const [eventTypeFormSubmitted, setEventTypeFormSubmitted] = useState(false);
  const [dayConfigurationModalOpen, setDayConfigurationModalOpen] = useState(false);
  const [editingDayConfigurationId, setEditingDayConfigurationId] = useState<string | null>(null);
  const [dayConfigurationFormState, setDayConfigurationFormState] = useState<DayConfigurationDialogFormState>(buildDayConfigurationFormState);
  const [dayConfigurationFormSubmitted, setDayConfigurationFormSubmitted] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [profileFirstName, setProfileFirstName] = useState(initialProfileFirstName);
  const [profileLastName, setProfileLastName] = useState(initialProfileLastName);
  const [profileSubmitAttempted, setProfileSubmitAttempted] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [profileSaveInfo, setProfileSaveInfo] = useState<string | null>(null);
  const [settingsWorkspaceTab, setSettingsWorkspaceTab] = useState<SettingsWorkspaceTab>("members");

  const orderedMembers = useMemo(
    () => [...householdData.familyMembers].sort((a, b) => a.order - b.order),
    [householdData.familyMembers]
  );

  const filteredContacts = useMemo(() => {
    const search = contactSearch.trim().toLowerCase();
    if (!search) {
      return householdData.contacts;
    }

    return householdData.contacts.filter((contact) => {
      const fullName = `${contact.firstName} ${contact.lastName ?? ""}`.trim().toLowerCase();
      return fullName.includes(search);
    });
  }, [contactSearch, householdData.contacts]);
  const canEditActiveHousehold = Boolean(activeHouseholdId) && !isContextLoading;
  const showHouseholdWorkspace = mode === "profile" && settingsSection === "households";
  const showProfileWorkspace = mode === "profile" && settingsSection === "profile";
  const showSettingsWorkspace = mode === "settings";

  const createHouseholdNameError = createHouseholdSubmitted && !newHouseholdName.trim();
  const profileFirstNameError = profileSubmitAttempted && !profileFirstName.trim();

  useEffect(() => {
    setSettingsSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setProfileFirstName(initialProfileFirstName);
    setProfileLastName(initialProfileLastName);
  }, [initialProfileFirstName, initialProfileLastName]);

  const openAddHousehold = () => {
    setEditingHouseholdId(null);
    setCreateHouseholdSubmitted(false);
    setCreateHouseholdError(null);
    setNewHouseholdName("");
    setHouseholdModalOpen(true);
  };

  const openEditHousehold = (household: HouseholdSummary) => {
    setEditingHouseholdId(household.id);
    setCreateHouseholdSubmitted(false);
    setCreateHouseholdError(null);
    setNewHouseholdName(household.name);
    setHouseholdModalOpen(true);
  };

  const closeAddHousehold = () => {
    if (isCreatingHousehold) {
      return;
    }
    setHouseholdModalOpen(false);
    setEditingHouseholdId(null);
    setCreateHouseholdSubmitted(false);
    setCreateHouseholdError(null);
  };

  const submitHousehold = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateHouseholdSubmitted(true);
    const trimmedName = newHouseholdName.trim();
    if (!trimmedName) {
      return;
    }

    const result = editingHouseholdId
      ? await onUpdateHousehold(editingHouseholdId, trimmedName)
      : await onCreateHousehold(trimmedName);
    if (!result.ok) {
      setCreateHouseholdError(result.error ?? `Could not ${editingHouseholdId ? "save" : "create"} household.`);
      return;
    }

    setCreateHouseholdError(null);
    setCreateHouseholdSubmitted(false);
    setEditingHouseholdId(null);
    setNewHouseholdName("");
    setHouseholdModalOpen(false);
  };

  const submitProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileSubmitAttempted(true);
    setProfileSaveInfo(null);
    setProfileSaveError(null);

    const firstName = profileFirstName.trim();
    const lastName = profileLastName.trim();
    if (!firstName) {
      return;
    }

    const result = await onSaveProfile(firstName, lastName);
    if (!result.ok) {
      setProfileSaveError(result.error ?? "Could not save profile.");
      return;
    }

    setProfileSaveInfo("Profile updated.");
  };

  const openAddMember = () => {
    setEditingMemberId(null);
    setMemberFormSubmitted(false);
    setMemberFormState({
      firstName: "",
      role: "",
      isChild: false,
      hatchParentingAway: false,
      schoolBuilding: "",
      schoolClass: "",
      schoolRoom: "",
      schoolSubjects: "",
      avatarColor: getBestAvailableColor(orderedMembers),
      visibleInCalendar: true,
    });
    setMemberModalOpen(true);
  };

  const openEditMember = (member: FamilyMember) => {
    setEditingMemberId(member.id);
    setMemberFormSubmitted(false);
    setMemberFormState(buildMemberFormState(member));
    setMemberModalOpen(true);
  };

  const closeMemberModal = () => {
    setMemberModalOpen(false);
    setEditingMemberId(null);
    setMemberFormSubmitted(false);
  };

  const submitMember = (event: FormEvent) => {
    event.preventDefault();
    setMemberFormSubmitted(true);
    const firstName = memberFormState.firstName.trim();
    if (!firstName) {
      return;
    }

    setHouseholdData((current) => {
      const members = [...current.familyMembers];
      if (editingMemberId) {
        const updated = members.map((member) =>
          member.id === editingMemberId
            ? {
                ...member,
                firstName,
                role: memberFormState.role.trim() || undefined,
                isChild: memberFormState.isChild,
                hatchParentingAway: memberFormState.hatchParentingAway,
                schoolBuilding: memberFormState.schoolBuilding.trim(),
                schoolClass: memberFormState.schoolClass.trim(),
                schoolRoom: memberFormState.schoolRoom.trim(),
                schoolSubjects: memberFormState.schoolSubjects.split("\n").map((subject) => subject.trim()).filter(Boolean),
                avatarColor: memberFormState.avatarColor,
                visibleInCalendar: memberFormState.visibleInCalendar,
              }
            : member
        );
        return { ...current, familyMembers: normalizeFamilyMembers(updated) };
      }

      const newMember: FamilyMember = {
        id: crypto.randomUUID(),
        firstName,
        role: memberFormState.role.trim() || undefined,
        isChild: memberFormState.isChild,
        hatchParentingAway: memberFormState.hatchParentingAway,
        schoolBuilding: memberFormState.schoolBuilding.trim(),
        schoolClass: memberFormState.schoolClass.trim(),
        schoolRoom: memberFormState.schoolRoom.trim(),
        schoolSubjects: memberFormState.schoolSubjects.split("\n").map((subject) => subject.trim()).filter(Boolean),
        avatarColor: memberFormState.avatarColor,
        visibleInCalendar: memberFormState.visibleInCalendar,
        order: members.length,
      };

      return { ...current, familyMembers: normalizeFamilyMembers([...members, newMember]) };
    });

    closeMemberModal();
  };

  const memberFirstNameError = memberFormSubmitted && !memberFormState.firstName.trim();
  const birthDay = contactFormState.birthDay.trim();
  const birthMonth = contactFormState.birthMonth.trim();
  const birthYear = contactFormState.birthYear.trim();
  const hasAnyBirthdayData = Boolean(birthDay || birthMonth || birthYear);
  const birthDayNumber = birthDay ? Number.parseInt(birthDay, 10) : undefined;
  const birthMonthNumber = birthMonth ? Number.parseInt(birthMonth, 10) : undefined;
  const contactFirstNameError = contactFormSubmitted && !contactFormState.firstName.trim();
  const contactBirthdayMissingError = contactFormSubmitted && hasAnyBirthdayData && (!birthDay || !birthMonth);
  const contactBirthdayRangeError =
    contactFormSubmitted &&
    ((birthDayNumber !== undefined && (birthDayNumber < 1 || birthDayNumber > 31)) ||
      (birthMonthNumber !== undefined && (birthMonthNumber < 1 || birthMonthNumber > 12)));

  const updateMemberRow = (memberId: string, updater: (member: FamilyMember) => FamilyMember) => {
    setHouseholdData((current) => ({
      ...current,
      familyMembers: normalizeFamilyMembers(current.familyMembers.map((member) => (member.id === memberId ? updater(member) : member))),
    }));
  };

  const moveMember = (memberId: string, direction: -1 | 1) => {
    setHouseholdData((current) => {
      const sorted = [...current.familyMembers].sort((a, b) => a.order - b.order);
      const fromIndex = sorted.findIndex((member) => member.id === memberId);
      const targetIndex = fromIndex + direction;

      if (fromIndex < 0 || targetIndex < 0 || targetIndex >= sorted.length) {
        return current;
      }

      const swapped = [...sorted];
      [swapped[fromIndex], swapped[targetIndex]] = [swapped[targetIndex], swapped[fromIndex]];

      return {
        ...current,
        familyMembers: swapped.map((member, index) => ({ ...member, order: index })),
      };
    });
  };

  const openAddContact = () => {
    setEditingContactId(null);
    setContactFormSubmitted(false);
    setContactFormState(buildContactFormState());
    setContactModalOpen(true);
  };

  const openEditContact = (contact: Contact) => {
    setEditingContactId(contact.id);
    setContactFormSubmitted(false);
    setContactFormState(buildContactFormState(contact));
    setContactModalOpen(true);
  };

  const closeContactModal = () => {
    setContactModalOpen(false);
    setEditingContactId(null);
    setContactFormSubmitted(false);
  };

  const submitContact = (event: FormEvent) => {
    event.preventDefault();
    setContactFormSubmitted(true);
    const firstName = contactFormState.firstName.trim();
    if (!firstName) {
      return;
    }

    const birthDay = contactFormState.birthDay.trim();
    const birthMonth = contactFormState.birthMonth.trim();
    const birthYear = contactFormState.birthYear.trim();
    const hasAnyBirthdayData = Boolean(birthDay || birthMonth || birthYear);

    if (hasAnyBirthdayData && (!birthDay || !birthMonth)) {
      return;
    }

    const birthDayNumber = birthDay ? Number.parseInt(birthDay, 10) : undefined;
    const birthMonthNumber = birthMonth ? Number.parseInt(birthMonth, 10) : undefined;
    const birthYearNumber = birthYear ? Number.parseInt(birthYear, 10) : undefined;

    if ((birthDayNumber && (birthDayNumber < 1 || birthDayNumber > 31)) || (birthMonthNumber && (birthMonthNumber < 1 || birthMonthNumber > 12))) {
      return;
    }

    const preparedContact: Contact = {
      id: editingContactId ?? crypto.randomUUID(),
      firstName,
      lastName: contactFormState.lastName.trim() || undefined,
      birthDay: birthDayNumber,
      birthMonth: birthMonthNumber,
      birthYear: birthYearNumber,
      email: contactFormState.email.trim() || undefined,
      mobilePhone: contactFormState.mobilePhone.trim() || undefined,
    };

    setHouseholdData((current) => {
      if (!editingContactId) {
        return { ...current, contacts: [...current.contacts, preparedContact] };
      }

      return {
        ...current,
        contacts: current.contacts.map((contact) => (contact.id === editingContactId ? preparedContact : contact)),
      };
    });

    closeContactModal();
  };

  const deleteContact = (contactId: string) => {
    if (!window.confirm("Delete this contact?")) {
      return;
    }
    setHouseholdData((current) => ({
      ...current,
      contacts: current.contacts.filter((contact) => contact.id !== contactId),
    }));
  };

  const openAddEventType = () => {
    setEditingEventTypeId(null);
    setEventTypeFormSubmitted(false);
    setEventTypeFormState(buildEventTypeFormState());
    setEventTypeModalOpen(true);
  };

  const openEditEventType = (eventType: EventType) => {
    setEditingEventTypeId(eventType.id);
    setEventTypeFormSubmitted(false);
    setEventTypeFormState(buildEventTypeFormState(eventType));
    setEventTypeModalOpen(true);
  };

  const closeEventTypeModal = () => {
    setEventTypeModalOpen(false);
    setEditingEventTypeId(null);
    setEventTypeFormSubmitted(false);
  };

  const submitEventType = (event: FormEvent) => {
    event.preventDefault();
    setEventTypeFormSubmitted(true);
    const name = eventTypeFormState.name.trim();
    if (!name) {
      return;
    }

    const icon = eventTypeFormState.icon.trim() || undefined;
    const color = eventTypeFormState.color.trim() || DEFAULT_EVENT_TYPE_COLOR;
    setHouseholdData((current) => {
      if (!editingEventTypeId) {
        return {
          ...current,
          eventTypes: [...current.eventTypes, { id: crypto.randomUUID(), name, icon, color, sortOrder: current.eventTypes.length }],
        };
      }

      return {
        ...current,
        eventTypes: current.eventTypes.map((eventType) =>
          eventType.id === editingEventTypeId ? { ...eventType, name, icon, color } : eventType
        ),
      };
    });
    closeEventTypeModal();
  };

  const deleteEventType = (eventTypeId: string) => {
    if (!window.confirm("Delete this event type?")) {
      return;
    }
    setHouseholdData((current) => ({
      ...current,
      eventTypes: current.eventTypes
        .filter((eventType) => eventType.id !== eventTypeId)
        .map((eventType, index) => ({ ...eventType, sortOrder: index })),
      events: current.events.map((householdEvent) =>
        householdEvent.eventTypeId === eventTypeId ? { ...householdEvent, eventTypeId: undefined } : householdEvent
      ),
    }));
  };

  const eventTypeNameError = eventTypeFormSubmitted && !eventTypeFormState.name.trim();
  const dayConfigurationStartDateError = dayConfigurationFormSubmitted && !dayConfigurationFormState.startDate;
  const dayConfigurationEndDateError = dayConfigurationFormSubmitted && !dayConfigurationFormState.endDate;
  const dayConfigurationRangeError =
    dayConfigurationFormSubmitted &&
    Boolean(
      dayConfigurationFormState.startDate &&
        dayConfigurationFormState.endDate &&
        dayConfigurationFormState.endDate < dayConfigurationFormState.startDate
    );

  const resetDayConfigurationForm = () => {
    setDayConfigurationFormState(buildDayConfigurationFormState());
    setDayConfigurationFormSubmitted(false);
    setEditingDayConfigurationId(null);
  };

  const openAddDayConfiguration = () => {
    resetDayConfigurationForm();
    setDayConfigurationModalOpen(true);
  };

  const openEditDayConfiguration = (dayConfigurationId: string) => {
    const dayConfiguration = householdData.dayConfigurations.find((item) => item.id === dayConfigurationId);
    if (!dayConfiguration) {
      return;
    }

    setEditingDayConfigurationId(dayConfigurationId);
    setDayConfigurationFormSubmitted(false);
    setDayConfigurationFormState({
      category: dayConfiguration.category,
      startDate: dayConfiguration.startDate,
      endDate: dayConfiguration.endDate,
      label: dayConfiguration.label ?? "",
    });
    setDayConfigurationModalOpen(true);
  };

  const closeDayConfigurationModal = () => {
    setDayConfigurationModalOpen(false);
    resetDayConfigurationForm();
  };

  const submitDayConfiguration = (event: FormEvent) => {
    event.preventDefault();
    setDayConfigurationFormSubmitted(true);

    if (
      !dayConfigurationFormState.startDate ||
      !dayConfigurationFormState.endDate ||
      dayConfigurationFormState.endDate < dayConfigurationFormState.startDate
    ) {
      return;
    }

    setHouseholdData((current) => ({
      ...current,
      dayConfigurations: editingDayConfigurationId
        ? current.dayConfigurations.map((existingDayConfiguration) =>
            existingDayConfiguration.id === editingDayConfigurationId
              ? {
                  ...existingDayConfiguration,
                  category: dayConfigurationFormState.category,
                  startDate: dayConfigurationFormState.startDate,
                  endDate: dayConfigurationFormState.endDate,
                  label: dayConfigurationFormState.label.trim() || undefined,
                }
              : existingDayConfiguration
          )
        : [
            ...current.dayConfigurations,
            {
              id: crypto.randomUUID(),
              category: dayConfigurationFormState.category,
              startDate: dayConfigurationFormState.startDate,
              endDate: dayConfigurationFormState.endDate,
              label: dayConfigurationFormState.label.trim() || undefined,
            },
          ],
    }));
    setDayConfigurationModalOpen(false);
    resetDayConfigurationForm();
  };

  const deleteDayConfiguration = (dayConfigurationId: string) => {
    if (!window.confirm("Delete this day configuration?")) {
      return;
    }
    setHouseholdData((current) => ({
      ...current,
      dayConfigurations: current.dayConfigurations.filter((dayConfiguration) => dayConfiguration.id !== dayConfigurationId),
    }));
  };

  const goBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    onGoHome();
  };

  return (
    <div className="dashboard-page settings-page">
      <header className="dashboard-header settings-header" role="banner">
        <button type="button" className="icon-button" onClick={goBack} title="Go back" aria-label="Go back">
          <ArrowBackIcon fontSize="small" />
        </button>
        <div className="header-branding">
          {moduleNavigation}
          <div>
            <h1>{mode === "profile" ? "Profile" : "Settings"}</h1>
            <p>
              {mode === "profile"
                ? "Manage your personal details and households"
                : activeHouseholdId
                  ? `Selected household: ${householdData.householdName}`
                  : "Select a household in Profile before editing household settings"}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onGoHome}
          title="Go to dashboard"
          aria-label="Go to dashboard"
        >
          <HomeIcon fontSize="small" />
        </button>
      </header>

      <main className="settings-main">
        {mode === "profile" ? (
          <div className="settings-tabs">
            <Tabs
              value={settingsSection}
              onChange={(_, value) => setSettingsSection(value as SettingsSection)}
              aria-label="Profile sections"
              centered
              textColor="inherit"
              indicatorColor="secondary"
              sx={{ "& .MuiTabs-indicator": { backgroundColor: "var(--text-primary)" } }}
            >
              <Tab value="profile" label="My profile" />
              <Tab value="households" label="My households" />
            </Tabs>
          </div>
        ) : null}

        {showSettingsWorkspace ? (
          <div className="settings-tabs" style={{ minWidth: 0 }}>
            <Tabs
              value={settingsWorkspaceTab}
              onChange={(_, value) => setSettingsWorkspaceTab(value as SettingsWorkspaceTab)}
              aria-label="Settings sections"
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              textColor="inherit"
              indicatorColor="secondary"
              sx={{ "& .MuiTabs-indicator": { backgroundColor: "var(--text-primary)" } }}
            >
              <Tab value="members" label="Members" />
              <Tab value="contacts" label="Contacts" />
              <Tab value="events" label="Events" />
              <Tab value="calendar" label="Calendar" />
              <Tab value="childcare" label="Childcare" />
              <Tab value="parenting-time" label="Parenting Time" />
              <Tab value="shared-links" label="Shared links" />
            </Tabs>
          </div>
        ) : null}

        {showProfileWorkspace ? (
          <section className="settings-card">
            <h2>My profile</h2>
            <form className="auth-form" onSubmit={submitProfile}>
              <div className="edit-grid">
                <label>
                  First name
                  <input
                    type="text"
                    value={profileFirstName}
                    onChange={(event) => setProfileFirstName(event.target.value)}
                    placeholder="First name"
                    autoComplete="given-name"
                  />
                </label>
                <label>
                  Last name
                  <input
                    type="text"
                    value={profileLastName}
                    onChange={(event) => setProfileLastName(event.target.value)}
                    placeholder="Last name"
                    autoComplete="family-name"
                  />
                </label>
              </div>
              <label>
                Email
                <input type="email" value={currentUserEmail} readOnly />
              </label>
              <label>
                Appearance
                <button
                  type="button"
                  className="primary-pill"
                  onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
                  title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                >
                  {theme === "dark" ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}{" "}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </button>
              </label>
              {profileFirstNameError ? <div role="alert">First name is required.</div> : null}
              {profileSaveError ? <div role="alert">{profileSaveError}</div> : null}
              {profileSaveInfo ? <div aria-live="polite">{profileSaveInfo}</div> : null}
              <div className="sheet-actions">
                <button type="submit" disabled={isProfileSaving}>
                  {isProfileSaving ? "Saving…" : "Save profile"}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        {showHouseholdWorkspace ? (
        <section className="settings-card">
          <div className="section-toolbar">
            <h2>Households</h2>
            <button type="button" className="primary-pill no-wrap-button" onClick={openAddHousehold} disabled={isCreatingHousehold || isContextLoading}>
              Create household
            </button>
          </div>

          {households.length === 0 ? (
            <div className="coming-soon-card">
              <strong>No households yet.</strong>
              <div>Create your first household to begin adding members and contacts.</div>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="settings-table" aria-label="Households">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Status</th>
                    <th className="actions-column">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {households.map((household) => {
                    const isSelected = household.id === activeHouseholdId;
                    return (
                      <tr key={household.id} className={isSelected ? "selected-household-row" : ""}>
                        <td>{household.name}</td>
                        <td>{isSelected ? <span className="selected-pill">Selected</span> : "—"}</td>
                        <td className="actions-cell">
                          <div className="icon-actions">
                            <button
                              type="button"
                              className="icon-button compact-icon-button"
                              onClick={() => openEditHousehold(household)}
                              disabled={isCreatingHousehold || isContextLoading}
                              aria-label={`Edit ${household.name}`}
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </button>
                            <button
                              type="button"
                              className="primary-pill"
                              onClick={() => onSwitchHousehold(household.id)}
                              disabled={isSelected || isContextLoading}
                            >
                              {isSelected ? "Active" : "Select"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {contextError ? (
            <div className="coming-soon-card">
              <strong>{contextError}</strong>
              <div>
                <button type="button" className="primary-pill" onClick={onRetryContextAction}>
                  Try again
                </button>
              </div>
            </div>
          ) : null}

          {isContextLoading ? (
            <div className="coming-soon-card">
              <strong>Loading selected household…</strong>
            </div>
          ) : null}

          <HouseholdDialog
            open={householdModalOpen}
            editing={Boolean(editingHouseholdId)}
            householdName={newHouseholdName}
            householdNameError={createHouseholdNameError}
            requestError={createHouseholdError}
            isSubmitting={isCreatingHousehold}
            onClose={closeAddHousehold}
            onSubmit={submitHousehold}
            onHouseholdNameChange={(value) => {
              setNewHouseholdName(value);
              setCreateHouseholdError(null);
            }}
          />
        </section>
        ) : null}

        {showSettingsWorkspace && settingsWorkspaceTab === "childcare" ? (
          <section className="settings-section">
            {!activeHouseholdId ? <div className="coming-soon-card">Select or create a household to manage childcare.</div>
              : isContextLoading || householdData.householdId !== activeHouseholdId ? <div role="status">Loading selected household…</div>
              : childcareRequest ? <ChildcareSettings key={activeHouseholdId} householdId={activeHouseholdId}
                members={householdData.familyMembers} request={childcareRequest} />
              : <div role="alert">Sign in to manage childcare.</div>}
          </section>
        ) : null}
        {showSettingsWorkspace && settingsWorkspaceTab === "parenting-time" ? (
          <section className="settings-section">
            {!activeHouseholdId ? <div className="coming-soon-card">Select or create a household to manage parenting time.</div>
              : isContextLoading || householdData.householdId !== activeHouseholdId ? <div role="status">Loading selected household…</div>
              : childcareRequest ? <ParentingTimeSettings key={activeHouseholdId} householdId={activeHouseholdId}
                members={householdData.familyMembers} request={childcareRequest} />
              : <div role="alert">Sign in to manage parenting time.</div>}
          </section>
        ) : null}
        {showSettingsWorkspace && settingsWorkspaceTab === "shared-links" ? (
          <section className="settings-section" style={{ minWidth: 0 }}>
            {!activeHouseholdId ? <div className="coming-soon-card">Select or create a household to manage shared links.</div>
              : isContextLoading || householdData.householdId !== activeHouseholdId ? <div role="status">Loading selected household…</div>
              : childcareRequest ? <SharedLinksSettings key={activeHouseholdId} householdId={activeHouseholdId} request={childcareRequest} />
              : <div role="alert">Sign in to manage shared links.</div>}
          </section>
        ) : null}
        {showSettingsWorkspace && settingsWorkspaceTab === "members" ? (
        <section className="settings-card">
          <div className="section-toolbar">
            <h2>Household Members</h2>
            <button type="button" className="primary-pill" onClick={openAddMember} disabled={!canEditActiveHousehold}>
              + Member
            </button>
          </div>

          {!activeHouseholdId ? <div className="coming-soon-card">Select or create a household to manage members.</div> : null}

          <div className="table-scroll">
            <table className="settings-table" aria-label="Household members">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Order</th>
                  <th>Visible</th>
                  <th className="actions-column">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(canEditActiveHousehold ? orderedMembers : []).map((member, index) => (
                  <tr key={member.id}>
                    <td>
                      <div className="member-header">
                        <span className="avatar" style={{ backgroundColor: member.avatarColor }}>
                          {member.firstName.charAt(0)}
                        </span>
                        <span>
                          {member.firstName}
                          {member.role ? <small> · {member.role}</small> : null}
                          {member.isChild === true ? <small> · Child{[member.schoolBuilding, member.schoolClass, member.schoolRoom].filter(Boolean).length
                            ? ` · ${[member.schoolBuilding, member.schoolClass, member.schoolRoom].filter(Boolean).join(" · ")}` : ""}</small> : null}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="icon-actions">
                        <button
                          type="button"
                          className="icon-button compact-icon-button"
                          onClick={() => moveMember(member.id, -1)}
                          disabled={index === 0}
                          title="Move up"
                        >
                          <ArrowUpwardIcon fontSize="small" />
                        </button>
                        <button
                          type="button"
                          className="icon-button compact-icon-button"
                          onClick={() => moveMember(member.id, 1)}
                          disabled={index === orderedMembers.length - 1}
                          title="Move down"
                        >
                          <ArrowDownwardIcon fontSize="small" />
                        </button>
                      </div>
                    </td>
                    <td>
                      <label className="switch-label">
                        <input
                          type="checkbox"
                          checked={member.visibleInCalendar}
                          onChange={(event) =>
                            updateMemberRow(member.id, (current) => ({ ...current, visibleInCalendar: event.target.checked }))
                          }
                        />
                        <span>{member.visibleInCalendar ? "On" : "Off"}</span>
                      </label>
                    </td>
                    <td className="actions-cell">
                      <button type="button" className="icon-button compact-icon-button"
                        aria-label={`Edit member ${member.firstName}`} onClick={() => openEditMember(member)}>
                        <EditOutlinedIcon fontSize="small" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <MemberDialog
            open={memberModalOpen}
            editing={Boolean(editingMemberId)}
            formState={memberFormState}
            firstNameError={memberFirstNameError}
            onClose={closeMemberModal}
            onSubmit={submitMember}
            onFirstNameChange={(value) => setMemberFormState((current) => ({ ...current, firstName: value }))}
            onRoleChange={(value) => setMemberFormState((current) => ({ ...current, role: value }))}
            onIsChildChange={(value) => setMemberFormState((current) => ({ ...current, isChild: value }))}
            onHatchParentingAwayChange={(value) => setMemberFormState((current) => ({ ...current, hatchParentingAway: value }))}
            onSchoolBuildingChange={(value) => setMemberFormState((current) => ({ ...current, schoolBuilding: value }))}
            onSchoolClassChange={(value) => setMemberFormState((current) => ({ ...current, schoolClass: value }))}
            onSchoolRoomChange={(value) => setMemberFormState((current) => ({ ...current, schoolRoom: value }))}
            onSchoolSubjectsChange={(value) => setMemberFormState((current) => ({ ...current, schoolSubjects: value }))}
            onAvatarColorChange={(value) => setMemberFormState((current) => ({ ...current, avatarColor: value }))}
            onVisibleInCalendarChange={(value) => setMemberFormState((current) => ({ ...current, visibleInCalendar: value }))}
          />
        </section>
        ) : null}

        {showSettingsWorkspace && settingsWorkspaceTab === "contacts" ? (
        <section className="settings-card">
          <div className="section-toolbar responsive-toolbar">
            <h2>Contact List</h2>
            <div className="toolbar-controls">
              <input
                type="search"
                placeholder="Search contacts"
                value={contactSearch}
                onChange={(event) => setContactSearch(event.target.value)}
                disabled={!canEditActiveHousehold}
              />
              <button
                type="button"
                className="primary-pill no-wrap-button"
                onClick={openAddContact}
                disabled={!canEditActiveHousehold}
              >
                + Contact
              </button>
            </div>
          </div>

          {!activeHouseholdId ? <div className="coming-soon-card">Select or create a household to manage contacts.</div> : null}

          <div className="table-scroll">
            <table className="settings-table" aria-label="Contacts">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Birthday</th>
                  <th>Mobile Phone</th>
                  <th className="actions-column">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(canEditActiveHousehold ? filteredContacts : []).map((contact) => (
                  <tr key={contact.id}>
                    <td>
                      <div className="member-header">
                        <span>{`${contact.firstName}${contact.lastName ? ` ${contact.lastName}` : ""}`}</span>
                      </div>
                    </td>
                    <td>{formatContactBirthday(contact)}</td>
                    <td>{contact.mobilePhone ?? "—"}</td>
                    <td className="actions-cell">
                      <div className="icon-actions">
                        <button
                          type="button"
                          className="icon-button compact-icon-button"
                          title="Edit contact"
                          onClick={() => openEditContact(contact)}
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </button>
                        <button
                          type="button"
                          className="icon-button compact-icon-button"
                          title="Delete contact"
                          onClick={() => deleteContact(contact.id)}
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ContactDialog
            open={contactModalOpen}
            editing={Boolean(editingContactId)}
            formState={contactFormState}
            firstNameError={contactFirstNameError}
            birthdayMissingError={contactBirthdayMissingError}
            birthdayRangeError={contactBirthdayRangeError}
            onClose={closeContactModal}
            onSubmit={submitContact}
            onFormStateChange={(updater) => setContactFormState((current) => updater(current))}
          />
        </section>
        ) : null}

        {showSettingsWorkspace && settingsWorkspaceTab === "events" ? (
        <section className="settings-card">
          <div className="section-toolbar">
            <h2>Event types</h2>
            <button type="button" className="primary-pill no-wrap-button" onClick={openAddEventType} disabled={!canEditActiveHousehold}>
              + Event type
            </button>
          </div>

          {!activeHouseholdId ? <div className="coming-soon-card">Select or create a household to manage event types.</div> : null}

          <div className="table-scroll">
            <table className="settings-table" aria-label="Event types">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Icon</th>
                  <th>Color</th>
                  <th className="actions-column">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(canEditActiveHousehold ? [...householdData.eventTypes].sort((a, b) => a.sortOrder - b.sortOrder) : []).map((eventType) => (
                  <tr key={eventType.id}>
                    <td>{eventType.name}</td>
                    <td>{eventType.icon ?? "—"}</td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                        <span
                          aria-hidden
                          style={{
                            width: "0.9rem",
                            height: "0.9rem",
                            borderRadius: "999px",
                            backgroundColor: eventType.color ?? DEFAULT_EVENT_TYPE_COLOR,
                            border: "1px solid var(--dialog-border)",
                          }}
                        />
                        {eventType.color ?? DEFAULT_EVENT_TYPE_COLOR}
                      </span>
                    </td>
                    <td className="actions-cell">
                      <div className="icon-actions">
                        <button
                          type="button"
                          className="icon-button compact-icon-button"
                          title="Edit event type"
                          onClick={() => openEditEventType(eventType)}
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </button>
                        <button
                          type="button"
                          className="icon-button compact-icon-button"
                          title="Delete event type"
                          onClick={() => deleteEventType(eventType.id)}
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <EventTypeDialog
            open={eventTypeModalOpen}
            editing={Boolean(editingEventTypeId)}
            formState={eventTypeFormState}
            nameError={eventTypeNameError}
            onClose={closeEventTypeModal}
            onSubmit={submitEventType}
            onFormStateChange={(updater) => setEventTypeFormState((current) => updater(current))}
          />
        </section>
        ) : null}

        {showSettingsWorkspace && settingsWorkspaceTab === "calendar" ? (
        <section className="settings-card">
          <div className="section-toolbar">
            <h2>Special Days</h2>
            <button type="button" className="primary-pill no-wrap-button" onClick={openAddDayConfiguration} disabled={!canEditActiveHousehold}>
              + Special day
            </button>
          </div>

          {!activeHouseholdId ? <div className="coming-soon-card">Select or create a household to configure special days.</div> : null}

          <div className="table-scroll">
            <table className="settings-table" aria-label="Special Days">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Date range</th>
                  <th>Marker</th>
                  <th className="actions-column">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(canEditActiveHousehold ? [...householdData.dayConfigurations] : [])
                  .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate))
                  .map((dayConfiguration) => (
                    <tr key={dayConfiguration.id}>
                      <td>
                        {(() => {
                          const option = DAY_CONFIGURATION_OPTIONS.find((entry) => entry.value === dayConfiguration.category);
                          if (!option) {
                            return getDayConfigurationLabel(dayConfiguration.category);
                          }
                          const CategoryIcon = option.defaultIcon;
                          return (
                            <span className="day-configuration-marker">
                              <CategoryIcon className="day-configuration-marker-icon" fontSize="inherit" />
                              {option.label}
                            </span>
                          );
                        })()}
                      </td>
                      <td>
                        {dayConfiguration.startDate}
                        {dayConfiguration.endDate !== dayConfiguration.startDate ? ` → ${dayConfiguration.endDate}` : ""}
                      </td>
                      <td>
                        {dayConfiguration.label
                          ? dayConfiguration.label
                          : (() => {
                              const option = DAY_CONFIGURATION_OPTIONS.find((entry) => entry.value === dayConfiguration.category);
                              if (!option) {
                                return "—";
                              }
                              const DefaultIcon = option.defaultIcon;
                              return (
                                <span className="day-configuration-marker">
                                  <DefaultIcon className="day-configuration-marker-icon" fontSize="inherit" />
                                  {option.defaultMarker}
                                </span>
                              );
                            })()}
                      </td>
                      <td className="actions-cell">
                        <div className="icon-actions">
                          <button
                            type="button"
                            className="icon-button compact-icon-button"
                            title="Edit day configuration"
                            onClick={() => openEditDayConfiguration(dayConfiguration.id)}
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </button>
                          <button
                            type="button"
                            className="icon-button compact-icon-button"
                            title="Delete day configuration"
                            onClick={() => deleteDayConfiguration(dayConfiguration.id)}
                          >
                            <DeleteOutlinedIcon fontSize="small" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <DayConfigurationDialog
            open={dayConfigurationModalOpen}
            editing={Boolean(editingDayConfigurationId)}
            formState={dayConfigurationFormState}
            categoryOptions={DAY_CONFIGURATION_OPTIONS}
            startDateError={dayConfigurationStartDateError}
            endDateError={dayConfigurationEndDateError}
            rangeError={dayConfigurationRangeError}
            onClose={closeDayConfigurationModal}
            onSubmit={submitDayConfiguration}
            onFormStateChange={(updater) => setDayConfigurationFormState((current) => updater(current))}
          />
        </section>
        ) : null}
      </main>
    </div>
  );
}
