# Velmont frontend

## Run locally

Use the [setup guide](../README.md#local-setup) to configure Laravel and create a database first. In a second terminal, run these commands from the project root.

```powershell
Set-Location frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run dev -- --host localhost --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173). The Vite server proxies both the API and Sanctum cookie requests. Keep the browser on the same host throughout sign-in and payment returns.

| Setting | Where | Local value |
| --- | --- | --- |
| API_URL | frontend/.env | http://127.0.0.1:8000 |
| VITE_API_URL | frontend/.env | /api |
| FRONTEND_URL | backend/.env | http://localhost:5173 |
| SANCTUM_STATEFUL_DOMAINS | backend/.env | Include localhost:5173 |

Restart Vite after editing the frontend environment. Keep provider credentials in the backend only.

## How a page loads

1. [main.jsx](../frontend/src/main.jsx) mounts the Redux provider and browser router.
2. [App.jsx](../frontend/src/App.jsx) restores the session and applies language and direction.
3. [AppRoutes.jsx](../frontend/src/routes/AppRoutes.jsx) selects the public layout or the authenticated portal.
4. [Portal.jsx](../frontend/src/routes/Portal.jsx) limits the visible routes by role. Laravel independently authorizes every protected request.

## Add a student screen

- Create a named component under `frontend/src/features/student/pages/`.
- Register a lazy import in [student.js](../frontend/src/routes/student.js). Include the corresponding navigation link in the portal layout if needed.
- Add the endpoint to [studentService.js](../frontend/src/features/student/services/studentService.js). Use the feature slice with `useQuery` or `useAction`. The shared [request client](../frontend/src/services/api.js) handles sessions and CSRF protection.
- Use `useI18n()` for both Arabic and English. Check the layout in both directions.
- Add a Laravel feature test for access by the intended role and rejection of unrelated accounts.

## Verify the student and instructor experience

Sign in to the student and instructor portals in separate browser profiles. With the main seed data, both demo users share CS201. Open the same section and select **Q&A**. Post a question, respond from the instructor portal and check the reply in the student portal. Students earn a badge for starting, reaching halfway and completing all lessons. Tied progress gets the same rank. The leaderboard hides names and requires three enrolled or completed students.

The development server sends a refresh event on the Vite WebSocket after a successful post. Each open board then reads its own authorized data from Laravel. Production builds and disconnected clients refresh visible boards every 15 seconds. Run the section posts migration before opening this tab.

On **My courses**, students can rank eligible suggestions by a learning goal when Gemini is configured. Plain suggestions do not call Gemini. Learners cannot use a prompt to bypass prerequisites.

## Checks

Run `npm run lint` and `npm run build` in the frontend folder. From the project root, run `node ops/check-api.mjs` with Laravel running. Review [the screenshots](../README.md#screenshots) for the example screens.
