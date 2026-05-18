# Deployment Cleanup Status

Last updated: 2026-05-22

## Cleaned

- Moved showcase/report/PPT/source-code material into `docs/showcase_materials/`.
- Moved planning and redesign notes into `docs/project_notes/`.
- Added `.vercelignore` for deployment packaging.
- Extended `.gitignore` for local logs, env files, temp files, archive zips, and generated media.
- Removed root `.server*`, `.client*`, `.dev*`, `.start*`, and `.where*` log/error files.
- Removed generated `client/dist` after build verification.
- Removed local `.codex-tools` and `supabase/.temp` generated folders.

## Kept Locally But Ignored

These files/folders may still exist locally, but should not be committed or deployed:

- `.env` files
- `node_modules/`
- `client/node_modules/`
- `SETUP_DATA.md`
- `skills-lock.json`
- `.agents/`
- `.vscode/`
- `doc for reference/*.zip`
- `data/imports/`

## Verification

Backend tests:

```text
npm run test --workspace server
Result: 120 passing
```

Frontend build:

```text
npm run build --workspace client
Result: passed
```

## Before GitHub Push

1. Review `git status --short`.
2. Add only source, migrations, docs, env examples, and seed manifest.
3. Do not add `.env`, logs, `node_modules`, local archive zips, or `SETUP_DATA.md`.
4. Confirm `server/data/archive4-seed-dataset.json` is included because it is the real demo dataset manifest.
5. Confirm all migration files `001` through `010` are included.

## Before Deployment

1. Apply Supabase migrations `001` through `010` to the live project.
2. Configure frontend environment variables.
3. Configure backend environment variables.
4. Keep `SHIPROCKET_MODE=dummy` for safe demo deployment unless real shipping is intended.
5. Use demo payment bypass only for presentation, or configure real Razorpay keys/webhook for live payment testing.
6. Run tests and frontend build again after final commit.
