# Source Code Submission Notes

## Include

- `client/`
- `server/`
- `supabase/migrations/`
- `server/data/archive4-seed-dataset.json`
- `server/scripts/importArchive4Seed.js`
- `README.md`
- `docs/`
- `.env.example` files
- `package.json`
- `package-lock.json`

## Do Not Include

- `.env`
- `node_modules/`
- `client/dist/`
- logs
- Supabase temp files
- extracted archive folders
- downloaded archive zip files
- real API keys

## Run Locally

```bash
npm install
npm run dev
```

## Test

```bash
npm run test --workspace server
npm run build --workspace client
```

## Explain Source Code In This Order

1. `client/src/App.jsx` for routes.
2. `client/src/pages/` for screens.
3. `server/index.js` for API setup.
4. `server/routes/` for modules.
5. `server/services/` for integrations.
6. `server/utils/` for business rules.
7. `supabase/migrations/` for schema and RLS.
8. `server/tests/` for verification.
