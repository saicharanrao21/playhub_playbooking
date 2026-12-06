# Engineering Setup & Local Development Guide

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Developer Setup Guide |
| **Purpose** | Step-by-step instructions to boot PostgreSQL, NestJS backend, React Admin SPA, and Customer/Partner Flutter apps locally |
| **Owner** | Developer Experience Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Release Playbook](02_RELEASE_PLAYBOOK.md), [verify-all.ps1](../tools/scripts/verify-all.ps1) |
| **Scope** | Local Workstation (Windows / macOS / Linux) |
| **References** | `backend/package.json`, `apps/admin/package.json`, `pubspec.yaml` |

---

## Prerequisites
- Node.js 20 LTS & npm 10+
- PostgreSQL 16 (with `btree_gist` extension enabled)
- Flutter 3.47+ / Dart 3.12+ SDK, Android SDK 36 & Java 17 (for Android builds)

## Quick Start Commands
1. **Backend API (`backend/`)**:
   - `cd backend`
   - `npm install`
   - `npx prisma migrate deploy`
   - `npx ts-node prisma/seed.ts`
   - `npm run start:dev`
2. **Admin Web Console (`apps/admin/`)**:
   - `cd apps/admin`
   - `npm install`
   - `npm run dev` (starts Vite on `http://localhost:5173`)
3. **Customer & Partner Flutter Apps**:
   - `cd apps/customer` -> `flutter pub get` -> `flutter run --dart-define=PLAYHUB_API_URL=http://localhost:3000/api/v1`
   - `cd apps/partner` -> `flutter pub get` -> `flutter run --dart-define=PLAYHUB_API_URL=http://localhost:3000/api/v1`
4. **Full Monorepo Gate Verification**:
   - `powershell -ExecutionPolicy Bypass -File tools/scripts/verify-all.ps1`
