# react-template

Personal starting point for new React SPAs hosted under `ruchij.com`. Mirrors the structure of `video-downloader-front-end`: React 19 + React Router 8 (SPA, no SSR) on Node 26, Vite 8, Vitest 5, TypeScript 7, oxlint, Tailwind CSS v4 + shadcn/ui, Sentry, Axios + Zod 4, auth/unauth layout split, Ansible playbooks for build artefacts and Docker, multi-stage GitHub Actions pipeline, and CDK deployment via the `react-app-cdk-deploy` library.

## Using this template

After cloning, run the one-shot initializer to rename the project:

```bash
./scripts/init-template.sh <new-project-name> ["New Display Name"]
```

- `<new-project-name>` — kebab-case (e.g. `payments-ui`). Replaces every occurrence of `react-template` across `package.json`, the workflow, playbooks, CDK, app source, and tests. Must match `^[a-z][a-z0-9-]*[a-z0-9]$` so it's valid for npm names, S3 bucket suffixes, Docker tags, and ghcr.io image paths.
- `<New Display Name>` — optional Title-Case form (e.g. `"Payments UI"`). Replaces `React Template` in meta tags and the UI. Defaults to a Title-Cased version of the kebab name.

The script also derives a PascalCase form from the kebab name and substitutes that into `ReactTemplate` (only used by the CDK stack name).

The script refuses to run on a dirty working tree (so the rename is reviewable as a single diff) and deletes itself when finished. After it returns:

```bash
npm install
git add -A && git commit -m "Initialize from react-template"
```

The following are intentionally **not** rewritten — change them by hand if you want to:

- GHCR namespace `ruchira088` (in `playbooks/tasks/build-and-publish-docker-image.yml`)
- AWS account ID `365562660444` and region `ap-southeast-2` (in `.github/workflows/build-pipeline.yml`)
- Base domain `ruchij.com` (in `playbooks/s3-upload.yml`, `cdk-deploy/bin/cdk-deploy.ts`, `app/services/{Config,ApiConfiguration}.ts`)

## Manual follow-ups (the rename can't do these)

- **Sentry**: create three projects in Sentry (dev / staging / prod), copy the DSNs into `app/services/Sentry.ts`. Empty strings disable Sentry per environment.
- **Logo, loader & favicon**: replace `app/images/small-logo.svg`, `app/images/loading.svg`, and `public/favicon.ico` (all three ship as generic slate placeholders).
- **AWS IAM trust policy**: the `arn:aws:iam::<account>:role/github_iam_role` must trust this new repo's GitHub Actions OIDC subject. Update the role's trust policy to include the new repo path.
- **GitHub environments**: in the new repo's settings, create `Staging` and `Production` environments to gate the deploy jobs (matches the workflow's `environment:` keys).
- **Hosted zone**: `cdk-deploy/cdk.context.json` is intentionally omitted; the first `cdk synth` will populate it with the Route53 lookup for `ruchij.com`.

## Project layout

```
.github/workflows/build-pipeline.yml   transpile/test -> S3 upload -> docker -> cdk deploy -> release
.github/dependabot.yml                 weekly grouped dependency PRs (npm root + cdk-deploy, GitHub Actions)
app/
  app.css                              Tailwind v4 entrypoint + shadcn CSS variables (light/dark)
  index.scss                           HydrateFallback loading-screen styles only
  components/ui/                       shadcn primitives (Button, Input, Label)
  components/ThemeToggle.tsx           sun/moon toggle wired to the config provider
  lib/utils.ts                         `cn` helper (clsx + tailwind-merge)
  pages/authenticated/                 layout that requires a token, exposes the user via useAuthenticatedUser(); HomePage stub
  pages/unauthenticated/               login (working) + signup (stub) under a public layout
  providers/                           ApplicationConfigurationProvider (theme + safe-mode context, toggles `.dark` on `<html>`)
  services/
    Config.ts                          environment detection by hostname
    ApiConfiguration.ts                base API URL inference + VITE_API_URL override
    Sentry.ts                          DSN-per-env init (placeholders)
    authentication/                    login/logout/getUser via axios + Zod; AuthenticationTokenStore owns the persisted token
    config/                            localStorage-backed app config
    http/                              axios client, 401 handler clears the token via AuthenticationTokenStore
    kv-store/                          generic typed localStorage abstraction
  models/                              Zod schemas for API objects
  types/                               Option, Either, Zod helpers
  utils/                               Formatter, StringUtils
cdk-deploy/                            wraps github:ruchira088/react-app-cdk-deploy
playbooks/                             ansible: s3 upload, docker build/publish, github release
scripts/
  env-vars.mjs                         injects VITE_GIT_BRANCH/VITE_GIT_COMMIT at build
  init-template.sh                     one-shot rename; deletes itself
tests/                                 mirrors app/; vitest + jsdom + testing-library
```

## Mock API for local dev

`npm run start` and `npm run build` both set `VITE_MOCK_API=true`, which swaps in `app/services/http/MockApi.ts` as the axios adapter. The three `/authentication/*` endpoints used by `AuthenticationService` are mocked so you can sign in with any non-empty email and password — no backend required. The mock remembers who signed in via localStorage, so the demo session survives a page reload. The login page shows a small banner when the mock is active. All other API calls 404 through the adapter so missing handlers are obvious.

This is on by default so the template is demo-able with no extra setup. Once you have a real backend, drop `VITE_MOCK_API=true` from `start` and `build` in `package.json`, and use `start:dev` / `start:local` / `start:staging` (which point at concrete API URLs) for local development.

## Styling & UI

- **Tailwind v4** is wired via `@tailwindcss/vite` in `vite.config.ts`. There is no `tailwind.config.*` — design tokens live as CSS variables in `app/app.css` under `:root` and `.dark`.
- **shadcn/ui** components are owned source, not a dependency. Add more with `npx shadcn@latest add <component>`; `components.json` is already set up (`~/components/ui`, `~/lib/utils`, neutral base color).
- **Dark mode** is class-based (`.dark` on `<html>`). The toggle in `AuthenticatedLayout`'s header writes through `useApplicationConfiguration().setTheme`, which persists to localStorage and applies the class.
- **Icons** are from `lucide-react`.

## Dependencies

Requires Node **26**, the current LTS (`engines.node: ^26.0.0`). Versions are the ranges declared in `package.json`; update this section whenever they change.

### Runtime

| Package | Version | Used for |
| --- | --- | --- |
| `react`, `react-dom` | `^19.3.1` | — |
| `react-router` | `^8.5.5` | SPA routing (`app/routes.ts`) |
| `isbot` | `^5.2.6` | not imported by app code, but **required** — `react-router typegen` re-adds it to `package.json` if it's missing |
| `@radix-ui/react-label`, `@radix-ui/react-slot` | `^2.1.21`, `^1.5.4` | primitives behind the shadcn `label` / `button` |
| `class-variance-authority` | `^0.7.1` | variant definitions in `app/components/ui/button.tsx` |
| `clsx`, `tailwind-merge` | `^2.1.1`, `^3.7.3` | the `cn` helper in `app/lib/utils.ts` |
| `tailwindcss`, `@tailwindcss/vite` | `^4.3.5` | styling; no `tailwind.config.*` |
| `tw-animate-css` | `^1.5.0` | imported at the top of `app/app.css` |
| `lucide-react` | `^1.96.0` | icons |
| `axios` | `^1.23.0` | `app/services/http/HttpClient.ts` |
| `zod` | `^4.6.7` | API schemas in `app/models/` |
| `luxon` | `^3.7.2` | `DateTime` / `Duration` in `app/types/Zod.ts` and `app/utils/Formatter.ts` |
| `@sentry/react` | `^11.29.0` | `app/services/Sentry.ts`, error capture in `app/root.tsx` |

Every runtime dependency above is either imported by `app/` or required by the build. `@dnd-kit/*`, `classnames` and `@react-router/node` were removed as unused — add `@dnd-kit` back if a project needs drag-and-drop, and reach for `cn` (`clsx` + `tailwind-merge`) rather than reinstalling `classnames`. `@react-router/node` is still installed transitively by `@react-router/dev`, so nothing needs it declared here.

### Dev

| Package | Version | Used for |
| --- | --- | --- |
| `@react-router/dev` | `^8.5.5` | dev server, typegen, `react-router build` |
| `vite` | `^8.4.6` | bundler (`vite.config.ts`) |
| `typescript` | `^7.1.2` | native (Go) `tsc` — see [Toolchain notes](#toolchain-notes) |
| `oxlint` | `^1.99.0` | linting (`.oxlintrc.json`) |
| `vitest`, `@vitest/coverage-v8`, `jsdom` | `^5.1.2`, `^5.1.2`, `^31.3.0` | tests + coverage in a DOM environment |
| `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event` | `^16.3.3`, `^8.0.0`, `^14.6.15` | component tests (`tests/setup.ts`) |
| `sass-embedded` | `^1.109.0` | compiles `app/index.scss`; held on 1.x because Vite 8.4's peer range is `^1.70.0` |
| `simple-git` | `^4.3.0` | `scripts/env-vars.mjs` reads branch/commit |
| `@types/node`, `@types/react`, `@types/react-dom`, `@types/luxon` | `^26.6.12`, `^19.3.4`, `^19.3.0`, `^3.7.6` | type definitions |

### `cdk-deploy/`

Separate `package.json`, installed independently: `aws-cdk` `^2.1152.0`, `react-app-cdk-deploy` (`github:ruchira088/react-app-cdk-deploy#v2`, the Node 26+ line; `#v1` stays on Node 22/24), plus `tsx` `^4.23.16`, `typescript` `^7.1.2` and `@types/node` `^26.6.12` as dev dependencies. It runs `tsx` rather than `ts-node` because TypeScript 7 removed the classic compiler API. `cdk-deploy/.npmrc` sets `allow-git=root` so npm 12, which blocks git dependencies by default, can install `react-app-cdk-deploy`.

## Toolchain notes

Worth knowing before you add tooling to a project stamped from this template.

- **TypeScript 7** is the native (Go) compiler. `tsc` is a native binary, and the `typescript` package no longer exposes the classic compiler API (`createProgram`, `SyntaxKind`, …) — that now lives behind a separate `typescript/unstable/*` surface. Tools built against the old API therefore **fail outright** on TS 7 rather than degrading. If you hit one, Microsoft documents a side-by-side install (`@typescript/typescript6`, exposed as `tsc6`) as the escape hatch.
- **Linting is [oxlint](https://oxc.rs)**, configured in `.oxlintrc.json`. It's Rust-based and doesn't use the TypeScript compiler API, which is exactly why it works with TS 7. `typescript-eslint` is not an option here — every published version caps TypeScript at `<6.1.0` and errors on TS 7 ([tracking issue](https://github.com/typescript-eslint/typescript-eslint/issues/10940)) — so the ESLint stack isn't installed. There are no type-aware lint rules; `tsc` is the source of truth for types.
- **The `~/*` → `app/*` alias** is declared in `tsconfig.json` and resolved by Vite natively (`resolve: { tsconfigPaths: true }`), set in both `vite.config.ts` and `vitest.config.ts`. No `vite-tsconfig-paths` plugin — a new Vite-based config needs that `resolve` block or `~/` imports won't resolve.

## Common scripts

```bash
npm run start          # dev server with mock API (VITE_MOCK_API=true)
npm run start:dev      # dev server pointing at PROD API
npm run start:local    # dev server pointing at https://api.localhost
npm run start:staging  # dev server pointing at staging API
npm run typecheck      # react-router typegen + tsc (TypeScript 7)
npm run lint           # oxlint over app/ and tests/
npm run lint:fix       # oxlint --fix
npm run test           # vitest watch
npm run test:coverage
npm run build          # react-router build (also ships VITE_MOCK_API=true)
npm run ci:checks      # typecheck + lint + test:coverage
```

## Deployment flow

1. Push to any branch -> `transpile-and-test` runs.
2. On success -> bundle uploaded to S3, Docker image pushed to ghcr.
3. Branch != `main` -> deploys to a per-branch subdomain via CDK. Dependabot branches (`dependabot/*`) skip this step.
4. Branch == `main` -> deploys to staging, then production (gated on GitHub environment), then creates a GitHub release.
5. Branch deleted -> `cleanup-branch-environment.yml` destroys that branch's stack. It refuses anything that resolves to the staging or production stack.

The bundle is uploaded under the raw branch name (`<branch>/<commit>/client.zip`, slashes and all), because that's the key `react-app-cdk-deploy` reads. Docker tags use the sanitized branch name instead.
