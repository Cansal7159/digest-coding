# Frontend Workspace

This directory contains the React + TypeScript frontend for CodeDigest.

## Responsibilities

- Accept a target project path from the user
- Trigger the backend digest flow
- Render the code graph
- Display file explanations, project summary, source code, and audio narration
- Support guided walkthrough and contextual follow-up questions

## Local Development

```bash
npm install
npm run dev
```

Default dev server:

```text
http://localhost:5173
```

The frontend currently expects the backend API at:

```text
http://localhost:8000
```

That value is defined in `src/hooks/useDigest.ts`.

For full project setup, use the root [README](../README.md).
