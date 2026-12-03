# DMC Vendor Management Frontend

The React application for the DMC vendor-management workflow. It includes the
admin login and dashboard, vendor invitations, OTP verification, and the vendor
registration portal.

## Requirements

- Node.js and npm
- The DMC Vendor Management backend API running locally or a deployed API

## Local setup

```bash
npm install
```

Create `.env.local` from `.env.example` and set the API base URL:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Start the development server:

```bash
npm run dev
```

Vite serves the app at `http://localhost:5173` by default.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint |

## Deploying to Vercel

Set the project root to this repository's root, use `npm run build` as the build
command, and `dist` as the output directory. Set `VITE_API_BASE_URL` in the
Vercel project environment variables to the deployed backend URL ending in
`/api`, then redeploy. Vite embeds this value during the build.

`vercel.json` includes the SPA fallback so direct visits and refreshes on
client-side routes such as `/login` load the React application.
