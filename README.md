# KUK MBA Prep Studio

A polished, responsive exam preparation workspace built for **Kurukshetra University MBA** students, powered by **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **MongoDB** (with **GridFS** private document storage), and **Auth.js** (Google Sign-In only).

> **Sample Demonstration Content Notice:** Pre-seeded subjects and questions (`isSample: true`) demonstrate the interface using the provided MBA study guides and presentation decks and are explicitly labeled as sample demonstration material, not official Kurukshetra University question papers. Administrators can archive sample data and publish verified materials from uploaded PDF textbooks and syllabi.

---

## Core Features

### Student Experience
- **Dashboard (`/`):** Personal metrics (average score, tests completed, questions answered, bookmarks, mistakes pool), recent test attempts, and **Suggested Topics to Review** based on accuracy below 80%.
- **Syllabus Browser (`/syllabus`):** Searchable, expandable subject → unit/module → topic breakdown with page/slide citations and direct Practice / Exam launchers.
- **Mock Test & Practice Builder (`/test/new`):** Filter by subject, unit, topic, difficulty (`easy`, `medium`, `hard`), question type (`mcq`, `true_false`), question count, timed vs. untimed mode, and personal pools (`Bookmarked`, `Previously Incorrect`, `Weak Topics`).
- **Distinct Practice Mode vs. Exam Mode (`/test/[attemptId]`):**
  - **Practice Mode:** Guided, untimed by default, immediate answer verification, grounded explanations, and exact document + page citations.
  - **Exam Mode:** Focused dark-slate header with mandatory countdown timer, auto-submit on expiry, Question Navigator Palette, **Flag for Review** markers, and explicit **Submit Confirmation** modal.
  - **Accessibility & Keyboard Shortcuts:** `1–4` selects an option, `←`/`→` navigates questions, `B` bookmarks, `F` flags for review (Exam Mode), `Enter` checks/advances (Practice Mode), plus `prefers-reduced-motion` support.
- **Results & Diagnostics (`/results/[attemptId]`):** Score summary, time taken, topic-level accuracy bars, **Topics to Revisit** callouts, and filterable question-by-question review with citations.
- **Private Study Deck (`/practice/review`):** Strictly scoped to the signed-in student's own bookmarked questions and previously incorrect answers.

### Admin & Source Material Pipeline (`/admin`)
- **Private PDF & Presentation Storage:** Uploaded files are persisted inside MongoDB **GridFS** (`source_pdfs` bucket) and never exposed under `public/`. Only authenticated administrators can stream raw files via `/api/admin/documents/[documentId]/file`.
- **Page-Wise Extraction & Honest Flagging:** Selectable text PDFs are parsed page-by-page (`pdf-parse`) and PPTX decks slide-by-slide (`jszip`). Scanned or image-rendered PDFs with zero/low selectable text are flagged as `needs_review` instead of fabricating content.
- **Candidate Syllabus & Question Generation:** Extracts candidate units/topics and strictly source-grounded `draft` / `needs_review` questions citing exact document filenames, page numbers, and verbatim excerpts.
- **Verification Queue (`/admin/questions`) & Syllabus Manager (`/admin/syllabus`):** Edit stems, options, answer keys, explanations, and citations; approve/flag questions; or archive sample data once official materials are ready.

---

## Local Setup

### 1. Prerequisites
- **Node.js** `20.9+` (tested with Node `22.x`) and `npm`
- **MongoDB** (local Docker container or **MongoDB Atlas** cluster)
- **Google Cloud Console** OAuth 2.0 Web Client credentials

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your secrets:

```bash
cp .env.example .env.local
```

| Variable | Description | Example |
|---|---|---|
| `MONGODB_URI` | MongoDB connection string (local or Atlas `mongodb+srv://...`) | `mongodb://127.0.0.1:27017/kuk_mba` |
| `MONGODB_DB_NAME` | Target MongoDB database name | `kuk_mba` |
| `AUTH_SECRET` | Random 32-byte secret (`openssl rand -base64 32`) | `base64-string` |
| `AUTH_URL` | Canonical app URL | `http://localhost:3000` |
| `AUTH_GOOGLE_ID` | Google OAuth 2.0 Client ID | `123456.apps.googleusercontent.com` |
| `AUTH_GOOGLE_SECRET` | Google OAuth 2.0 Client Secret | `GOCSPX-...` |
| `ADMIN_EMAILS` | Comma-separated Google emails automatically assigned the `admin` role on sign-in | `prof@example.com,admin@example.com` |
| `MAX_UPLOAD_MB` | Maximum PDF/PPTX upload size in MB (default `25`) | `25` |

> Never commit `.env.local` or secrets to Git. `.gitignore` ignores all `.env*` files except `.env.example`.

---

## MongoDB Setup

### Option A: Local MongoDB via Docker
```bash
docker run -d --name kuk-mba-mongo -p 27017:27017 mongo:7
```

### Option B: MongoDB Atlas
1. Create a free M0 or dedicated cluster in [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a database user with read/write permissions for the `kuk_mba` database.
3. Add your deployment/local IP addresses under **Network Access**.
4. Copy the SRV connection string into `MONGODB_URI`:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/kuk_mba?retryWrites=true&w=majority
   ```

### Seed Database & Indexes
Run the idempotent seed script to create all MongoDB indexes (`users`, `subjects`, `syllabus_units`, `source_documents`, `questions`, `test_attempts`, `student_bookmarks`), seed the source-grounded sample catalog, and import any binaries staged in `storage/private-sources/` privately into GridFS:

```bash
npm run seed
```

---

## Google OAuth Configuration (Auth.js)

This application uses **Google Sign-In exclusively** via Auth.js v5 (`next-auth`) — password-based login is intentionally omitted.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **APIs & Services → OAuth consent screen**, select **External** (or Internal for Workspace), and fill in your app name (`KUK MBA Prep Studio`) and support email.
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
4. Choose **Web application**.
5. Add **Authorized JavaScript origins**:
   - Local: `http://localhost:3000`
   - Production: `https://your-production-domain.com`
6. Add **Authorized redirect URIs**:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://your-production-domain.com/api/auth/callback/google`
7. Copy the **Client ID** and **Client Secret** into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in `.env.local`.
8. Add your Google email address to `ADMIN_EMAILS` so you receive `admin` privileges upon signing in.

---

## Running Locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

- Without Google OAuth configured yet, visitors can still explore the **Syllabus**, **Mock Test Builder**, and **Sample Practice / Exam Demo** (`/test/sample`).
- Once signed in with Google, student test attempts, scores, bookmarks, and topic analytics are persisted privately per user in MongoDB.

---

## PDF Upload & Admin Workflow

1. Sign in with an email listed in `ADMIN_EMAILS`.
2. Navigate to **Admin → PDF & Source Uploads** (`/admin/documents`).
3. Choose an existing subject or create a new subject code/title, select material kind (`PDF Textbook`, `Official Syllabus PDF`, `CDOE Study Guide`, or `Lecture Deck`), and upload your `.pdf` or `.pptx` file.
4. Review the extraction output:
   - **Ready:** Selectable text extracted page-by-page; click **Inspect Extracted** to view page text and apply detected Units/Topics to the syllabus.
   - **Needs Review:** Low or zero selectable text (e.g., scanned/image-only PDFs). The system flags these documents instead of inventing content.
5. Open **Question Review Queue** (`/admin/questions`) to inspect auto-extracted `draft` and `needs_review` questions alongside their source page excerpts, edit wording/options if needed, and click **Approve** to publish them to students.
6. Once official materials are published, visit **Subjects & Syllabus** (`/admin/syllabus`) and click **Archive Sample Content** to replace the sample demonstration bank.

---

## Deployment

### Deploying to Vercel (or Node.js Hosting)
1. Provision a **MongoDB Atlas** cluster and obtain `MONGODB_URI`.
2. Add production redirect URI `https://<your-domain>/api/auth/callback/google` in Google Cloud Console.
3. Configure all environment variables in your hosting dashboard:
   - `MONGODB_URI`, `MONGODB_DB_NAME`
   - `AUTH_SECRET`, `AUTH_URL` (`https://<your-domain>`)
   - `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`
   - `ADMIN_EMAILS`
4. Run `npm run build` (uses Next.js 16 Turbopack with `serverExternalPackages` configured for `mongodb`, `pdf-parse`, `pdfjs-dist`, `@napi-rs/canvas`, and `jszip`).
5. Run `npm run seed` against your production MongoDB URI if you want initial syllabus structure seeded, or start uploading PDFs directly as an Admin.

---

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Production build (`next build`)
- `npm run start` — Start production server
- `npm run lint` — Run ESLint checks
- `npm run seed` — Seed MongoDB indexes, source-grounded sample catalog, and private GridFS files
