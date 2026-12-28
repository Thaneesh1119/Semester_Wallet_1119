export const BRAND = {
  name: "SEMESTER WALLET",
  subtitle: "Your Entire Degree. In One Wallet.",
  tagline: "Your semester ends. Your knowledge stays.",
  category: "Academic Intelligence",
  colors: {
    burgundy: "#790B13",
    ivory: "#FFF0DC",
    darkBurgundy: "#45060D",
    richCrimson: "#A61020",
    champagne: "#E8D5B7",
  },
} as const;

export const RESOURCE_CATEGORIES = [
  { value: "handwritten_notes", label: "Handwritten Notes" },
  { value: "digital_notes", label: "Digital Notes" },
  { value: "textbook", label: "Authorised Textbooks" },
  { value: "faculty_material", label: "Faculty-Shared Materials" },
  { value: "presentation", label: "PowerPoint Presentations" },
  { value: "previous_paper", label: "Previous Question Papers" },
  { value: "important_questions", label: "Important Questions" },
  { value: "assignment", label: "Assignments" },
  { value: "formula_sheet", label: "Formula Sheets" },
  { value: "revision_notes", label: "Revision Notes" },
  { value: "lab_manual", label: "Laboratory Manuals" },
  { value: "programming_code", label: "Programming Codes" },
  { value: "viva_questions", label: "Viva Questions" },
  { value: "syllabus", label: "Syllabus Documents" },
  { value: "reference_material", label: "Reference Materials" },
] as const;

export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number]["value"];

export const LAB_STATUSES = [
  { value: "not_started", label: "Not Started", color: "bg-ivory-400/20 text-ivory-300" },
  { value: "observation_completed", label: "Observation Completed", color: "bg-amber-500/20 text-amber-200" },
  { value: "record_written", label: "Record Written", color: "bg-sky-500/20 text-sky-200" },
  { value: "submitted", label: "Submitted", color: "bg-indigo-500/20 text-indigo-200" },
  { value: "signed", label: "Signed", color: "bg-emerald-500/20 text-emerald-200" },
  { value: "pending_correction", label: "Pending Correction", color: "bg-rose-500/25 text-rose-200" },
] as const;

export type LabStatus = (typeof LAB_STATUSES)[number]["value"];

export const SUPPORTED_UPLOAD_EXTENSIONS = [
  ".pdf", ".docx", ".pptx", ".xlsx", ".jpg", ".jpeg", ".png", ".txt",
  ".c", ".cpp", ".py", ".java",
] as const;

export const SUPPORTED_UPLOAD_ACCEPT = SUPPORTED_UPLOAD_EXTENSIONS.join(",");

export interface GradingScalePreset {
  id: string;
  name: string;
  scale: number;
  grades: { label: string; points: number; minPercent: number }[];
}

export const GRADING_SCALES: GradingScalePreset[] = [
  {
    id: "jntu-10",
    name: "10-Point Indian Engineering (O / A+ / A / B+ / B / C / F)",
    scale: 10,
    grades: [
      { label: "O", points: 10, minPercent: 90 },
      { label: "A+", points: 9, minPercent: 80 },
      { label: "A", points: 8, minPercent: 70 },
      { label: "B+", points: 7, minPercent: 60 },
      { label: "B", points: 6, minPercent: 50 },
      { label: "C", points: 5, minPercent: 40 },
      { label: "F", points: 0, minPercent: 0 },
    ],
  },
  {
    id: "anna-10",
    name: "10-Point University Standard (S / A / B / C / D / E / U)",
    scale: 10,
    grades: [
      { label: "S", points: 10, minPercent: 90 },
      { label: "A", points: 9, minPercent: 80 },
      { label: "B", points: 8, minPercent: 70 },
      { label: "C", points: 7, minPercent: 60 },
      { label: "D", points: 6, minPercent: 50 },
      { label: "E", points: 5, minPercent: 45 },
      { label: "U", points: 0, minPercent: 0 },
    ],
  },
  {
    id: "gpa-4",
    name: "4.0 GPA Scale (A / A- / B+ / B / C / D / F)",
    scale: 4,
    grades: [
      { label: "A", points: 4.0, minPercent: 93 },
      { label: "A-", points: 3.7, minPercent: 90 },
      { label: "B+", points: 3.3, minPercent: 87 },
      { label: "B", points: 3.0, minPercent: 83 },
      { label: "B-", points: 2.7, minPercent: 80 },
      { label: "C", points: 2.0, minPercent: 70 },
      { label: "D", points: 1.0, minPercent: 60 },
      { label: "F", points: 0.0, minPercent: 0 },
    ],
  },
];

export const BADGE_DEFINITIONS = [
  { slug: "first-contributor", name: "First Contributor", description: "Shared your first verified academic resource.", criteria: "Upload 1 approved resource" },
  { slug: "knowledge-sharer", name: "Knowledge Sharer", description: "Consistently empowers peers with study materials.", criteria: "Upload 5 approved resources" },
  { slug: "subject-specialist", name: "Subject Specialist", description: "Top-rated contributor across a core subject.", criteria: "Avg rating ≥ 4.5 on 3+ resources" },
  { slug: "laboratory-expert", name: "Laboratory Expert", description: "Published complete lab records, diagrams, or viva prep.", criteria: "Upload 3 lab manuals" },
  { slug: "senior-mentor", name: "Senior Mentor", description: "Preserved Academic Inheritance archives for junior batches.", criteria: "Share 3 inheritance archives" },
  { slug: "semester-hero", name: "Semester Hero", description: "Fulfilled multiple student resource requests.", criteria: "Fulfill 3 requests" },
  { slug: "academic-legacy", name: "Academic Legacy", description: "Built a lasting verified archive before graduation.", criteria: "10+ resources & 50+ helpful votes" },
] as const;

export const DESKTOP_NAV_ITEMS = [
  { label: "Home", href: "/dashboard", icon: "Home" },
  { label: "Semester Wallet", href: "/wallet", icon: "Wallet" },
  { label: "Academic Library", href: "/library", icon: "Library" },
  { label: "Question Papers", href: "/papers", icon: "FileSearch" },
  { label: "Lab Wallet", href: "/labs", icon: "FlaskConical" },
  { label: "Exam Mode", href: "/exam-mode", icon: "Target" },
  { label: "Resource Requests", href: "/requests", icon: "MessageSquarePlus" },
  { label: "Attendance", href: "/attendance", icon: "CalendarCheck2" },
  { label: "GPA Calculator", href: "/gpa", icon: "Calculator" },
  { label: "Calendar", href: "/calendar", icon: "Calendar" },
  { label: "Semester AI", href: "/ai", icon: "Sparkles" },
  { label: "Personal Wallet", href: "/personal-wallet", icon: "FolderLock" },
  { label: "Projects", href: "/projects", icon: "Users" },
  { label: "PDF Tools", href: "/pdf-tools", icon: "FileText" },
  { label: "Contributions", href: "/contributions", icon: "Award" },
  { label: "Notifications", href: "/notifications", icon: "Bell" },
  { label: "Settings", href: "/settings", icon: "Settings" },
] as const;

export const SYSTEM_LIMITATIONS = [
  {
    title: "Cloud Sync & Accounts",
    detail:
      "Multi-device sync, Google Sign-In, password recovery, email verification, and cloud storage require configuring Supabase credentials (NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY) in .env.local.",
  },
  {
    title: "Semester AI & Paper Analysis",
    detail:
      "AI chat, viva mode, answer evaluation, and question paper intelligence require a server-side GEMINI_API_KEY. When unconfigured, the app stays fully usable with local tools and clearly reports that AI is offline.",
  },
  {
    title: "AI Accuracy Disclaimer",
    detail:
      "AI explanations and historical paper trends are study aids, not guarantees. Previous question frequency reflects historical occurrence only and never predicts or guarantees future exam questions.",
  },
  {
    title: "Storage & Upload Restrictions",
    detail:
      "Uploads are limited to 25 MB per file in supported academic formats (PDF, DOCX, PPTX, XLSX, JPG, PNG, TXT, C, C++, Python, Java). Uploaded source code files are strictly read-only and are NEVER executed.",
  },
  {
    title: "Offline & Browser Capabilities",
    detail:
      "English voice dictation depends on browser support for the Web Speech API (best in Chrome/Edge). PDF processing, OCR, Attendance, GPA, Labs, Exam Mode, and IndexedDB caching work locally without internet.",
  },
] as const;
