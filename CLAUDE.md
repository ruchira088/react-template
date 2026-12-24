# Repository guide

Guidance for coding agents working in this repository. Read as `CLAUDE.md` by Claude Code and as `AGENTS.md` (a symlink to this file) by Codex and other agent CLIs.

## What this repo is

A personal template for new React SPAs hosted under `ruchij.com`. New projects are stamped out with `./scripts/init-template.sh <kebab-name> ["Display Name"]`, which rewrites every occurrence of `react-template` / `React Template` / `ReactTemplate` and then deletes itself. Keep the codebase generic and demo-able with no backend (see mock API below).

## Commands

```bash
npm run start                # dev server with mock API (VITE_MOCK_API=true)
npm run typecheck            # react-router typegen + tsc
npm run lint                 # oxlint over app/ and tests/ (config in .oxlintrc.json)
npm run test                 # vitest watch mode
npm run test:run             # vitest single pass
npm run ci:checks            # typecheck + lint + test:coverage (what CI runs)
npx vitest run tests/services/AuthenticationService.test.ts   # single test file
npx vitest run -t "test name"                                 # single test by name
```

Every commit auto-bumps the patch version in `package.json` and `package-lock.json` via the checked-in `.githooks/pre-commit` hook (activated by the `prepare` script). A manually staged change to `"version"` suppresses the auto-bump.

## Dependencies

Node 26, the current LTS (`engines.node: ^26.0.0`; also pinned in `.nvmrc`, the Dockerfile's `node:26-slim` base image, and `node-version` in the CI workflow — bump all of them together). The load-bearing versions: React 19.3, React Router 8.5 (`react-router` + `@react-router/dev`), Vite 8.4, Vitest 5.1 + jsdom 31, TypeScript 7.1, oxlint 1.99, Tailwind 4.3 (`tailwindcss` + `@tailwindcss/vite`), Zod 4.6, axios 1.23, Luxon 3.7, `@sentry/react` 11.29. Testing Library (`react` 16.3, `jest-dom` 8, `user-event` 14.6). `sass-embedded` compiles `app/index.scss` and is held on 1.x: Vite 8.4's peer range is `^1.70.0`, so 2.x fails to install with `ERESOLVE` until Vite widens it; `simple-git` 4 powers `scripts/env-vars.mjs` (named `simpleGit` import — v4 has no default export). `@types/node` is deliberately held on the 26 line (in both `package.json` files) to track `engines.node` — don't bump it to a newer major while the runtime is Node 26. shadcn's runtime deps are `@radix-ui/react-label`, `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`, `lucide-react`.

`cdk-deploy/` has its own `package.json` (installed separately): `aws-cdk` 2.x, `react-app-cdk-deploy` from GitHub, and `tsx` — not `ts-node`, which needs the removed TS compiler API. Its `.npmrc` sets `allow-git=root`: npm 12 refuses git dependencies by default (`EALLOWGIT`), which would break `npm ci` there. Keep it. The library is consumed via its major alias tag (`#v2`, the Node 26+ line). The lockfile pins a commit, so pick up new releases by re-resolving: run `npm install --allow-git=all` in `cdk-deploy/`. To change the ref, edit `package.json` and run the same command. The one-off `--allow-git=all` is needed because npm treats a git dep whose ref differs from the lockfile's as non-root, so `root` refuses it until the lockfile is rewritten; a clean `npm ci` afterwards works under `root`.

The dependency list is kept minimal — every runtime dependency is imported by `app/` or required by the build. `@dnd-kit/*`, `classnames` and `@react-router/node` were removed as unused; `@react-router/node` is still resolvable transitively via `@react-router/dev`. Use `cn` from `~/lib/utils` rather than reintroducing `classnames`.

`isbot` is the exception: no source file imports it, but **`react-router typegen` will silently rewrite `package.json` to re-add it** (as a bare `"isbot": "^5"`, appended out of sorted order) and run an install that prunes `devDependencies`, which leaves `node_modules` broken until the next `npm install`. Don't remove it. If it does get re-added, restore the pinned `^5.2.2` in sorted position and re-run `npm install`.

Dependabot (`.github/dependabot.yml`) raises weekly grouped PRs for npm (root and `cdk-deploy/`) and GitHub Actions; `@types/node` majors are ignored there for the reason above. Dependabot PRs don't touch `README.md`, so the version references below still need syncing when one is merged.

**When you change a dependency — add, remove, or bump a version — update `README.md` in the same change.** Its `## Dependencies` section lists every package with its version range, and the intro paragraph and `## Toolchain notes` section name specific versions too. Grep `README.md` for the old version string before finishing.

## Toolchain constraints

Two deliberate choices here are unusual enough to break assumptions. Read this before adding any TypeScript-aware tooling.

- **TypeScript 7 is the native (Go) compiler.** `tsc` is a native binary, and the `typescript` npm package no longer exports the classic compiler API — `require("typescript")` gives you `{version, versionMajorMinor}` and nothing else. `createProgram`, `SyntaxKind` etc. now live behind a new, different `typescript/unstable/*` surface. So **any tool that consumes the old TS API will fail on install or at runtime**, not merely warn. If you genuinely need such a tool, the escape hatch is Microsoft's documented side-by-side layout — `"typescript": "npm:@typescript/typescript6@^6.0.2"` (ships its binary as `tsc6`) alongside `"@typescript/native": "npm:typescript@^7.0.2"` (owns `tsc`) — but that reintroduces TS 6 into the tree, so prefer a TS 7-native tool.
- **Linting is oxlint, not ESLint** (`.oxlintrc.json`; there is no `eslint.config.js`). oxlint is Rust-based and never touches the TS compiler API, which is what makes it compatible with TS 7. Consequences:
  - `typescript-eslint` **cannot** be added — every version caps TypeScript at `<6.1.0` and hard-errors on TS 7. Tracking: typescript-eslint#10940. The whole ESLint stack was removed for this reason.
  - There are **no type-aware lint rules**, and there never were in this template. `tsc` is the sole source of truth for types.
  - Rule names are plugin-prefixed (`typescript/no-unused-vars`, `no-empty`). oxlint's `correctness` category replaces `eslint:recommended` + `tseslint:recommended`; coverage is close but not identical. The `typescript` / `unicorn` / `oxc` plugins are on; `react` is off by default.
  - Unused variables and args are ignored when prefixed with `_` (`argsIgnorePattern` / `varsIgnorePattern`). Under `tests/**`, unused-vars is a warning and `no-explicit-any` is off.

## Architecture

- **React Router 8 SPA, no SSR** (`ssr: false` in `react-router.config.ts`). All routes are declared in `app/routes.ts` using two layouts: `pages/authenticated/AuthenticatedLayout.tsx` (checks the stored token on mount, validates it against the API, renders only the header chrome until validation succeeds, redirects to `/sign-in?redirect=...` on failure, and hands the validated `User` to child routes — read it with `useAuthenticatedUser()`) and `pages/unauthenticated/UnauthenticatedLayout.tsx` (sign-in / sign-up).
- **Path alias**: `~/*` maps to `app/*`, declared once in `tsconfig.json` and resolved by Vite natively via `resolve: { tsconfigPaths: true }` — set in **both** `vite.config.ts` and `vitest.config.ts`. There is no `vite-tsconfig-paths` plugin; if you add another Vite-based config, it needs that `resolve` block too or `~/` imports won't resolve.
- **Functional style**: `app/types/Option.ts` and `Either.ts` are used pervasively instead of null checks (`maybeToken.fold(...)`). API objects are Zod schemas in `app/models/`, parsed with `zodParse` from `app/types/Zod.ts`.
- **HTTP layer**: single axios instance in `app/services/http/HttpClient.ts`. Base URL comes from `app/services/ApiConfiguration.ts` (inferred from hostname, overridable with `VITE_API_URL`). A response interceptor removes the stored auth token on any 401 via `app/services/authentication/AuthenticationTokenStore.ts` — the token store is a separate module precisely so `HttpClient` and `AuthenticationService` don't import each other; keep it that way. When `VITE_MOCK_API=true` (default for `start` and `build`), `MockApi.ts` is installed as the axios adapter: the three `/authentication/*` endpoints are mocked (any non-empty credentials work; the signed-in email is persisted via `KeyValueStore` so reloads keep the session) and everything else 404s so missing handlers are obvious.
- **Post-sign-in redirects**: `app/services/authentication/Redirect.ts` builds the `?redirect=` URL (`signInPath`) and validates it on the way back (`safeRedirectPath`). The parameter is attacker-controlled, so always route it through `safeRedirectPath` rather than navigating to it directly.
- **Persistence**: `app/services/kv-store/KeyValueStore.ts` is a typed localStorage abstraction (`KeySpace` with key/value codecs). The auth token and app config are stored through it, not via raw `localStorage`.
- **Theme/config**: `ApplicationConfigurationProvider` holds theme + safe-mode context, persists via the config service, and toggles the `.dark` class on `<html>`. An inline script in `root.tsx`'s `<head>` applies the stored theme before first paint (reading `APPLICATION_CONFIGURATION_STORAGE_KEY`), so the loading screen styles key off `.dark`, not `prefers-color-scheme`.
- **Styling**: Tailwind v4 via `@tailwindcss/vite` — there is no `tailwind.config.*`; design tokens are CSS variables in `app/app.css` under `:root` and `.dark`. shadcn/ui components are owned source in `app/components/ui/` (add more with `npx shadcn@latest add <component>`; `components.json` is configured).
- **Tests**: `tests/` mirrors `app/` one-to-one; vitest + jsdom + Testing Library with globals enabled and setup in `tests/setup.ts`. Coverage only counts `app/**` and is gated by thresholds in `vitest.config.ts` (90% statements/functions/lines, 75% branches) — `npm run test:coverage` fails below them.
- **Deployment**: GitHub Actions (`.github/workflows/build-pipeline.yml`) → Ansible playbooks (`playbooks/`) for S3 upload and Docker/ghcr publish → CDK (`cdk-deploy/`, wraps `react-app-cdk-deploy`). Non-`main` branches deploy to per-branch subdomains (except `dependabot/*`); `main` goes staging → production → GitHub release. Deleting a branch runs `cleanup-branch-environment.yml`, which destroys its stack. That workflow runs on `main`, so it passes the deleted branch as `DEPLOY_BRANCH` (read by `cdk-deploy/bin/cdk-deploy.ts` as the library's `branch` override) and refuses to destroy anything that resolves to the staging or production stack. The S3 bundle key must use the **raw** branch name (`git_branch_raw` in `playbooks/tasks/git-info.yml`), because `react-app-cdk-deploy` looks it up unsanitized. The sanitized `git_branch` is only for Docker tags. Mismatching them is what made every Dependabot deploy fail with a 404 on `client.zip`. `cdk-deploy/` is excluded from vitest.

## Intentionally hardcoded

The GHCR namespace (`ruchira088`), AWS account/region, and base domain (`ruchij.com`) are deliberately not templated by `init-template.sh` — don't "fix" them into variables.
