# Agent Info

Generally speaking, you should browse the codebase to figure out what is going on.

We have a few "philosophies" I want to make sure we honor throughout development:

### 1. Performance above all else

When in doubt, do the thing that makes the app feel the fastest to use.

This includes things like

- Optimistic updates
- Avoiding waterfalls in anything from js to file fetching

### 2. Good defaults

Users should expect things to behave well by default. Less config is best.

### 3. Security

We want to make things convenient, but we don't want to be insecure. Be thoughtful about how things are implemented. Use auth and auth checks where they make sense to.

## Build Commands
Always use `pnpm` as package manager
**Do not run**: `pnpm dev` or any dev prefixed script (assume already running), `pnpm build` (CI only)

## Git and GitHub Operation Guidelines
- Branch naming: `feat|chore|fix|refactor|etc/<5-or-less-word-name>`
- Commit messages: always make atomic conventional commits

## Tech Stack and libs
- Framework: NextJS 16
- MUST REFER: React Query patterns [Reference no: 4]
- Frontend: React 19 [Reference no: 3]
- Backend/Database: PostgreSQL & Redis
- Icons: Lucide Animated and Lucide [Reference no: 1, 2]
All references are present at the end of this file.

## Directory Structure

```md
.
├── .gitignore
├── .next
│   └── types
│       ├── cache-life.d.ts
│       ├── routes.d.ts
│       └── validator.ts
├── AGENTS.md
├── biome.json
├── next-env.d.ts
├── next.config.ts
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── postcss.config.mjs
├── public
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
├── README.md
├── src
│   └── app
│       ├── favicon.ico
│       ├── globals.css
│       ├── layout.tsx
│       └── page.tsx
└── tsconfig.json
```

## Key Patterns

**State Management**: Local React State -> Jotai atoms (shared state) -> Zustand (complex state)

## Code Style
- **Imports**: Use `import type` for type-only imports; prefer namespace imports (`import * as React from "react"`)
- **Naming**: PascalCase for components, camelCase variables, kebab-case files
- **Unused vars**: Prefix with `_` (e.g., `_unused`)
- **No code comments**: unless complex logic requires explanation

Always run `pnpm lint` after completing a task to ensure no lint/format issues.

## References/links:
1. Icons (Lucide-Animated): https://lucide-animated.com/
2. Icons Fallback (Lucide): https://lucide.dev/guide/
3. React docs: https://react.dev/reference/react
4. Awesome React Query Patterns: https://github.com/josefbender/react-patterns/raw/refs/heads/main/react-query/README.md
