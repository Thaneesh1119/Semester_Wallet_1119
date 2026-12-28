"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  clearPrivateOfflineData,
  idbDelete,
  idbGet,
  idbGetAll,
  idbPut,
} from "@/lib/offline/db";
import type {
  AIConversationItem,
  AppPreferences,
  AttendanceSubjectItem,
  CalendarEventItem,
  GradeRecord,
  LabExperimentItem,
  LibraryResource,
  NotificationItem,
  PrivateDocItem,
  ProjectItem,
  ResourceRequestItem,
  StudentProfile,
  SubjectItem,
  WalletFolder,
} from "@/lib/types";
import { generateId } from "@/lib/utils";

const DEFAULT_PREFERENCES: AppPreferences = {
  theme: "dark",
  cinematicAnimations: true,
  webCursorEnabled: false,
  rememberMeDefault: true,
  minAttendancePercent: 75,
  aiResponseLength: "balanced",
  aiLearningLevel: "intermediate",
  aiPrivacyConsent: false,
  browserNotifications: false,
  showOnLeaderboard: true,
  totalSemesters: 8,
};

interface AppContextValue {
  ready: boolean;
  isOnline: boolean;
  supabaseConfigured: boolean;
  user: User | null;
  profile: StudentProfile | null;
  preferences: AppPreferences;
  subjects: SubjectItem[];
  resources: LibraryResource[];
  requests: ResourceRequestItem[];
  attendance: AttendanceSubjectItem[];
  grades: GradeRecord[];
  labs: LabExperimentItem[];
  calendar: CalendarEventItem[];
  privateDocs: PrivateDocItem[];
  folders: WalletFolder[];
  projects: ProjectItem[];
  notifications: NotificationItem[];
  aiConversations: AIConversationItem[];
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  saveProfile: (profile: StudentProfile) => Promise<void>;
  upsertItem: <T extends { id: string }>(
    store:
      | "subjects"
      | "resources"
      | "requests"
      | "attendance"
      | "grades"
      | "labs"
      | "calendar"
      | "privateDocs"
      | "folders"
      | "projects"
      | "notifications"
      | "aiConversations",
    item: T
  ) => Promise<void>;
  deleteItem: (
    store:
      | "subjects"
      | "resources"
      | "requests"
      | "attendance"
      | "grades"
      | "labs"
      | "calendar"
      | "privateDocs"
      | "folders"
      | "projects"
      | "notifications"
      | "aiConversations",
    id: string
  ) => Promise<void>;
  pushNotification: (title: string, body: string, category?: NotificationItem["category"], link?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAll: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [resources, setResources] = useState<LibraryResource[]>([]);
  const [requests, setRequests] = useState<ResourceRequestItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSubjectItem[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [labs, setLabs] = useState<LabExperimentItem[]>([]);
  const [calendar, setCalendar] = useState<CalendarEventItem[]>([]);
  const [privateDocs, setPrivateDocs] = useState<PrivateDocItem[]>([]);
  const [folders, setFolders] = useState<WalletFolder[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [aiConversations, setAiConversations] = useState<AIConversationItem[]>([]);

  const supabaseConfigured = isSupabaseConfigured();

  const applyThemeAndMotion = useCallback((prefs: AppPreferences) => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", prefs.theme);
    if (!prefs.cinematicAnimations) {
      document.documentElement.classList.add("reduce-motion");
    } else {
      document.documentElement.classList.remove("reduce-motion");
    }
  }, []);

  const loadFromIndexedDB = useCallback(async () => {
    const [
      prefRow,
      profRow,
      sub,
      res,
      req,
      att,
      grd,
      lab,
      cal,
      pdocs,
      flds,
      proj,
      notif,
      conv,
    ] = await Promise.all([
      idbGet<AppPreferences & { id: string }>("preferences", "current"),
      idbGet<StudentProfile>("profile", "current"),
      idbGetAll<SubjectItem>("subjects"),
      idbGetAll<LibraryResource>("resources"),
      idbGetAll<ResourceRequestItem>("requests"),
      idbGetAll<AttendanceSubjectItem>("attendance"),
      idbGetAll<GradeRecord>("grades"),
      idbGetAll<LabExperimentItem>("labs"),
      idbGetAll<CalendarEventItem>("calendar"),
      idbGetAll<PrivateDocItem>("privateDocs"),
      idbGetAll<WalletFolder>("folders"),
      idbGetAll<ProjectItem>("projects"),
      idbGetAll<NotificationItem>("notifications"),
      idbGetAll<AIConversationItem>("aiConversations"),
    ]);

    const mergedPrefs: AppPreferences = prefRow
      ? { ...DEFAULT_PREFERENCES, ...prefRow }
      : DEFAULT_PREFERENCES;
    setPreferences(mergedPrefs);
    applyThemeAndMotion(mergedPrefs);
    if (profRow) setProfile(profRow);
    setSubjects(sub);
    setResources(res.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    setRequests(req.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setAttendance(att);
    setGrades(grd);
    setLabs(lab.sort((a, b) => a.experimentNumber - b.experimentNumber));
    setCalendar(cal.sort((a, b) => a.startAt.localeCompare(b.startAt)));
    setPrivateDocs(pdocs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setFolders(flds);
    setProjects(proj);
    setNotifications(notif.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setAiConversations(conv.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }, [applyThemeAndMotion]);

  const refreshAll = useCallback(async () => {
    await loadFromIndexedDB();
    const supabase = createClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      setUser(data.user || null);
      if (data.user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", data.user.id)
          .single();
        if (prof) {
          const mapped: StudentProfile = {
            id: "current",
            email: prof.email,
            fullName: prof.full_name || "",
            avatarUrl: prof.avatar_url || undefined,
            role: prof.role || "student",
            universityName: prof.university_name || "",
            collegeName: prof.college_name || "",
            degreeName: prof.degree_name || "",
            branchName: prof.branch_name || "",
            regulationCode: prof.regulation_code || "",
            admissionYear: prof.admission_year || new Date().getFullYear(),
            currentSemester: prof.current_semester || 1,
            totalSemesters: prof.total_semesters || 8,
            studentIdNumber: prof.student_id_number || undefined,
            onboardingCompleted: Boolean(prof.onboarding_completed),
            contributionPoints: prof.contribution_points || 0,
          };
          setProfile(mapped);
          await idbPut("profile", mapped);
        }
      }
    }
    setReady(true);
  }, [loadFromIndexedDB]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOnline(navigator.onLine);
      const onOnline = () => setIsOnline(true);
      const onOffline = () => setIsOnline(false);
      window.addEventListener("online", onOnline);
      window.addEventListener("offline", onOffline);
      refreshAll();

      const supabase = createClient();
      const sub = supabase?.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user || null);
      });

      return () => {
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
        sub?.data.subscription.unsubscribe();
      };
    }
  }, [refreshAll]);

  const updatePreferences = useCallback(
    async (patch: Partial<AppPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        applyThemeAndMotion(next);
        idbPut("preferences", { id: "current", ...next }).catch(() => {});
        return next;
      });
    },
    [applyThemeAndMotion]
  );

  const saveProfile = useCallback(
    async (next: StudentProfile) => {
      const stored = { ...next, id: "current" };
      setProfile(stored);
      await idbPut("profile", stored);
      const supabase = createClient();
      if (supabase && user) {
        await supabase
          .from("profiles")
          .update({
            full_name: next.fullName,
            university_name: next.universityName,
            college_name: next.collegeName,
            degree_name: next.degreeName,
            branch_name: next.branchName,
            regulation_code: next.regulationCode,
            admission_year: next.admissionYear,
            current_semester: next.currentSemester,
            total_semesters: next.totalSemesters,
            student_id_number: next.studentIdNumber || null,
            onboarding_completed: next.onboardingCompleted,
          })
          .eq("id", user.id);
      }
    },
    [user]
  );

  const upsertItem = useCallback(async <T extends { id: string }>(
    store:
      | "subjects"
      | "resources"
      | "requests"
      | "attendance"
      | "grades"
      | "labs"
      | "calendar"
      | "privateDocs"
      | "folders"
      | "projects"
      | "notifications"
      | "aiConversations",
    item: T
  ) => {
    await idbPut(store, item);
    const updater = <S extends { id: string }>(list: S[], next: S) => {
      const idx = list.findIndex((i) => i.id === next.id);
      if (idx >= 0) {
        const copy = [...list];
        copy[idx] = next;
        return copy;
      }
      return [next, ...list];
    };
    switch (store) {
      case "subjects":
        setSubjects((l) => updater(l, item as unknown as SubjectItem));
        break;
      case "resources":
        setResources((l) => updater(l, item as unknown as LibraryResource));
        break;
      case "requests":
        setRequests((l) => updater(l, item as unknown as ResourceRequestItem));
        break;
      case "attendance":
        setAttendance((l) => updater(l, item as unknown as AttendanceSubjectItem));
        break;
      case "grades":
        setGrades((l) => updater(l, item as unknown as GradeRecord));
        break;
      case "labs":
        setLabs((l) => updater(l, item as unknown as LabExperimentItem));
        break;
      case "calendar":
        setCalendar((l) => updater(l, item as unknown as CalendarEventItem));
        break;
      case "privateDocs":
        setPrivateDocs((l) => updater(l, item as unknown as PrivateDocItem));
        break;
      case "folders":
        setFolders((l) => updater(l, item as unknown as WalletFolder));
        break;
      case "projects":
        setProjects((l) => updater(l, item as unknown as ProjectItem));
        break;
      case "notifications":
        setNotifications((l) => updater(l, item as unknown as NotificationItem));
        break;
      case "aiConversations":
        setAiConversations((l) => updater(l, item as unknown as AIConversationItem));
        break;
    }
  }, []);

  const deleteItem = useCallback(async (
    store:
      | "subjects"
      | "resources"
      | "requests"
      | "attendance"
      | "grades"
      | "labs"
      | "calendar"
      | "privateDocs"
      | "folders"
      | "projects"
      | "notifications"
      | "aiConversations",
    id: string
  ) => {
    await idbDelete(store, id);
    switch (store) {
      case "subjects":
        setSubjects((l) => l.filter((i) => i.id !== id));
        break;
      case "resources":
        setResources((l) => l.filter((i) => i.id !== id));
        break;
      case "requests":
        setRequests((l) => l.filter((i) => i.id !== id));
        break;
      case "attendance":
        setAttendance((l) => l.filter((i) => i.id !== id));
        break;
      case "grades":
        setGrades((l) => l.filter((i) => i.id !== id));
        break;
      case "labs":
        setLabs((l) => l.filter((i) => i.id !== id));
        break;
      case "calendar":
        setCalendar((l) => l.filter((i) => i.id !== id));
        break;
      case "privateDocs":
        setPrivateDocs((l) => l.filter((i) => i.id !== id));
        break;
      case "folders":
        setFolders((l) => l.filter((i) => i.id !== id));
        break;
      case "projects":
        setProjects((l) => l.filter((i) => i.id !== id));
        break;
      case "notifications":
        setNotifications((l) => l.filter((i) => i.id !== id));
        break;
      case "aiConversations":
        setAiConversations((l) => l.filter((i) => i.id !== id));
        break;
    }
  }, []);

  const pushNotification = useCallback(
    async (
      title: string,
      body: string,
      category: NotificationItem["category"] = "system",
      link?: string
    ) => {
      const item: NotificationItem = {
        id: generateId(),
        title,
        body,
        category,
        link,
        read: false,
        createdAt: new Date().toISOString(),
      };
      await upsertItem("notifications", item);
      if (
        preferences.browserNotifications &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification(title, { body, icon: "/icons/icon-192.svg" });
      }
    },
    [preferences.browserNotifications, upsertItem]
  );

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setPrivateDocs([]);
    setFolders([]);
    setAiConversations([]);
    setAttendance([]);
    setGrades([]);
    setNotifications([]);
    await clearPrivateOfflineData();
  }, []);

  return (
    <AppContext.Provider
      value={{
        ready,
        isOnline,
        supabaseConfigured,
        user,
        profile,
        preferences,
        subjects,
        resources,
        requests,
        attendance,
        grades,
        labs,
        calendar,
        privateDocs,
        folders,
        projects,
        notifications,
        aiConversations,
        updatePreferences,
        saveProfile,
        upsertItem,
        deleteItem,
        pushNotification,
        signOut,
        refreshAll,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
