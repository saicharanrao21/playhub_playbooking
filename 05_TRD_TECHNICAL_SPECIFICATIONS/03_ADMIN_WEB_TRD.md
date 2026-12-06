# PlayHub Admin Web Dashboard TRD

| Field | Value |
| :--- | :--- |
| **Title** | PlayHub Admin Web Console TRD |
| **Purpose** | Frontend architecture for `apps/admin` React 19 SPA, typed API transport, Vitest, and Playwright E2E testing |
| **Owner** | Enterprise Frontend Lead |
| **Version** | 2.0.0 |
| **Last Updated** | 2026-12-05 |
| **Status** | Approved |
| **Related Docs** | [Backend TRD](01_BACKEND_TRD.md) |
| **Scope** | `apps/admin/` |
| **References** | `apps/admin/package.json`, `apps/admin/vite.config.ts` |

---

## Technical Stack
- **Core**: React 19, TypeScript 5.7, Vite 6, React Router v7, Tailwind CSS v4 (`@tailwindcss/vite`).
- **Visualization & Iconography**: `recharts` for revenue & booking charts, `lucide-react` icons.
- **API Client (`src/api/client.ts`)**: Native `fetch` wrapper injecting `Authorization: Bearer` tokens from `localStorage`, single-flight refresh lock on HTTP 401, and INR currency formatting.
- **Automated Verification**: Vitest + Testing Library unit suite (`npm test`) and Playwright Chromium E2E test suite (`playwright.config.ts`, `e2e/admin.spec.ts`).
