# Testing & Verification Checklist – SEMESTER WALLET

## Automated Unit Tests (`npm test`)
Located in `src/lib/calculations.test.ts` (Vitest):
- Attendance Intelligence: zero-class safety, exact classes required to reach target, safe buffer skips, 100% target edge case.
- SGPA & CGPA Calculator: credit-weighted SGPA, CGPA across semesters, active backlogs, target CGPA required future SGPA, unachievable ceiling detection.
- Answer Evaluation & Revision Planner: exact match, equivalent phrasing, Levenshtein spelling tolerance, revision schedule with final mock day.
- File Upload Validation: allows PDF/DOCX/PPTX/XLSX/JPG/PNG/TXT/C/C++/Python/Java; rejects `.exe`, `.sh`, and oversized (>25 MB) files.

## Manual Verification Flow (Multi-Account & Cross-Device)
1. **Password Visibility Toggle**: Visit `/auth/login`, `/auth/register`, and `/auth/reset-password`; verify every password field hides characters by default and clicking Eye/EyeOff reveals/hides without clearing text or submitting.
2. **Persistent Login & Remember Me**: Confirm Remember Me is checked by default; toggle "Shared Device" and verify `sw_session_only=1` cookie is set. After browser restart with Remember Me enabled and Supabase configured, user stays authenticated and `/auth/login` redirects to `/dashboard`.
3. **3D Wallet & Web-Shooting Transitions**: On `/` click "Open My Wallet →" and verify glove + ivory silk strands + elastic transition (~780 ms). Toggle reduced motion in `/settings` and verify instant transition.
4. **Uploads & Duplicates**: Upload a file on `/upload`; re-upload the same file and verify SHA-256 duplicate alert triggers.
5. **PDF Tools**: Merge two PDFs, extract selected pages, rotate pages, and build an A4 sheet from JPG/PNG images on `/pdf-tools`.
6. **AI Security & Voice**: On `/ai`, confirm `/api/ai/chat` returns HTTP 503 `GEMINI_UNCONFIGURED` transparently when `GEMINI_API_KEY` is missing, and returns live English Gemini replies once configured. Confirm attachment requests require explicit Privacy Consent.
7. **Offline Mode**: Disconnect network, verify offline banner appears and Attendance/GPA/Labs/PDF Tools continue working from IndexedDB.
