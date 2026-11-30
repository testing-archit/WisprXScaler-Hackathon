# ASHA Saathi development

Use `ASHA_Saathi_Codex_Build_Spec.md` for the clinical-demo workflow and acceptance scenarios. The existing hackathon entry point is a Node 24 web app with SQLite, an IndexedDB outbox and no required credentials.

- Start from the repository root with `docker compose up --build`. Check the actual register on port 3000.
- Keep all demo records synthetic. Voice extraction produces editable drafts. Only explicit confirmation writes a visit.
- Keep versioned screening logic shared between browser and server. Add boundary tests for rule changes and preserve previously stored evaluations.
- Exercise API changes with duplicate operations and a server restart. Run `node --test app/test/*.mjs` on Node 24.
