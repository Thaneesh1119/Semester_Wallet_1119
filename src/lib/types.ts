import type { LabStatus, ResourceCategory } from "./constants";

export type UserRole =
  | "student"
  | "contributor"
  | "moderator"
  | "college_admin"
  | "platform_admin";

export interface StudentProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  role: UserRole;
  universityName: string;
  collegeName: string;
  degreeName: string;
  branchName: string;
  regulationCode: string;
  admissionYear: number;
  currentSemester: number;
  totalSemesters: number;
  studentIdNumber?: string;
  onboardingCompleted: boolean;
  contributionPoints: number;
}

export interface SemesterRecord {
  id: string;
  number: number;
  academicYear: string;
  subjectsCount: number;
  progressPercent: number;
  resourcesCount: number;
  pendingAssignments: number;
  attendancePercent: number | null;
  sgpa: number | null;
  status: "completed" | "active" | "upcoming";
}

export interface SubjectItem {
  id: string;
  semesterNumber: number;
  code: string;
  name: string;
  credits: number;
  isLab: boolean;
  professorName?: string;
  units: { number: number; title: string; completed: boolean }[];
}

export interface LibraryResource {
  id: string;
  title: string;
  description: string;
  category: ResourceCategory;
  universityName: string;
  collegeName: string;
  regulationCode: string;
  branchName: string;
  semesterNumber: number;
  subjectName: string;
  unitNumber?: number;
  academicYear: string;
  batchYear?: number;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  sha256Hash?: string;
  fileBlobId?: string;
  fileUrl?: string;
  textContent?: string;
  contributorName: string;
  isInheritance: boolean;
  isOutdated: boolean;
  isVerified: boolean;
  isWithdrawn: boolean;
  ratingAvg: number;
  ratingCount: number;
  helpfulCount: number;
  unhelpfulCount: number;
  downloadsCount: number;
  viewsCount: number;
  bookmarked?: boolean;
  versions: { version: number; note: string; createdAt: string; fileName: string }[];
  comments: { id: string; author: string; body: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface ResourceRequestItem {
  id: string;
  title: string;
  subjectName: string;
  semesterNumber: number;
  branchName: string;
  regulationCode: string;
  category: ResourceCategory;
  description: string;
  requesterName: string;
  upvotesCount: number;
  upvotedByMe?: boolean;
  status: "open" | "fulfilled" | "closed";
  fulfilledResourceTitle?: string;
  createdAt: string;
}

export interface AttendanceSubjectItem {
  id: string;
  name: string;
  code: string;
  semesterNumber: number;
  attended: number;
  total: number;
  minTargetPercent: number;
  weeklyDays: string[];
  history: { id: string; date: string; status: "present" | "absent" | "cancelled"; note?: string }[];
}

export interface GradeRecord {
  id: string;
  semesterNumber: number;
  subjectName: string;
  subjectCode: string;
  credits: number;
  gradeLabel: string;
  gradePoints: number;
  isBacklog: boolean;
  backlogCleared: boolean;
}

export interface LabExperimentItem {
  id: string;
  semesterNumber: number;
  labName: string;
  experimentNumber: number;
  title: string;
  aim: string;
  apparatus: string;
  theory: string;
  circuitDiagramDataUrl?: string;
  observationTable: { colA: string; colB: string; colC: string }[];
  calculations: string;
  procedure: string;
  codeLanguage: string;
  codeSnippet: string;
  sampleOutput: string;
  result: string;
  vivaQuestions: { question: string; answer: string }[];
  status: LabStatus;
  dueDate?: string;
  updatedAt: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  type:
    | "class"
    | "exam"
    | "assignment"
    | "lab"
    | "project_review"
    | "workshop"
    | "hackathon"
    | "competition"
    | "internship"
    | "holiday"
    | "reminder";
  description: string;
  startAt: string;
  endAt?: string;
  location?: string;
  completed: boolean;
}

export interface PrivateDocItem {
  id: string;
  folderId: string | null;
  title: string;
  docType: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  blobId: string;
  isFavourite: boolean;
  shareToken?: string;
  shareExpiresAt?: string;
  sharePermission: "none" | "view" | "download";
  createdAt: string;
}

export interface WalletFolder {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  semesterNumber: number;
  subjectName: string;
  type: "individual" | "group";
  deadline: string;
  status: "planning" | "active" | "review" | "completed";
  members: {
    id: string;
    name: string;
    role: string;
    email?: string;
    peerRating?: number;
    ratingExplanation?: string;
    disputeNote?: string;
    disputeStatus: "none" | "open" | "resolved";
  }[];
  tasks: {
    id: string;
    title: string;
    assigneeId: string;
    dueDate: string;
    status: "todo" | "in_progress" | "done";
    evidenceNote?: string;
  }[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: "system" | "request" | "attendance" | "exam" | "inheritance" | "project";
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface AIChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: { name: string; type: string; size: number }[];
  createdAt: string;
}

export interface AIConversationItem {
  id: string;
  title: string;
  groupLabel: string;
  mode: "chat" | "explain" | "code" | "math" | "exam_answer" | "viva" | "compare";
  pinned: boolean;
  messages: AIChatMessage[];
  updatedAt: string;
}

export interface AppPreferences {
  theme: "dark" | "light";
  cinematicAnimations: boolean;
  webCursorEnabled: boolean;
  rememberMeDefault: boolean;
  minAttendancePercent: number;
  aiResponseLength: "concise" | "balanced" | "detailed";
  aiLearningLevel: "beginner" | "intermediate" | "advanced";
  aiPrivacyConsent: boolean;
  browserNotifications: boolean;
  showOnLeaderboard: boolean;
  totalSemesters: number;
  customGloveArtDataUrl?: string;
}
