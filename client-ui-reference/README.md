# AutoTender

AutoTender is a local tender workspace for DCK Construction. The React and TypeScript client manages tender intake, estimating and bid writing. A local Node.js server serves the compiled site and handles optional AI requests.

## Develop and verify

Use Node.js 24 and npm. From the folder containing `package.json`, run:

```sh
npm ci
npm run dev
```

Open the address printed by Vite. After running `npm run build`, `npm start` runs the local server at http://127.0.0.1:4173/. The development server and release server can use different ports and therefore different browser storage.

| Command | Purpose |
| --- | --- |
| `npm run check` | Type-check the client and flag unused declarations. |
| `npm test` | Run the drawing command and measurement regression tests with Node's test runner. |
| `npm run format:check` | Check TypeScript, JSX, handwritten JavaScript and CSS against the pinned Prettier version. |
| `npm run format` | Apply the same formatting rules. |
| `npm run build` | Type-check and regenerate the release in `dist/`. |

Edit files in `src/` or `server/`. For a release, rebuild before starting the local release server.

## Optional AI processing

For document analysis, supplier contact suggestions and free-form drawing instructions, set `OPENAI_API_KEY` on the local server or in a private `.env.local` beside this README. Optionally set `AUTOTENDER_MODEL` to a Responses API model with file, image and web-search support. Restart the application after changing these values. Keep credentials out of the frontend and distributable archives. Provider usage is billed to the configured account.

The assistant and project intake show an OpenAI option when the local bridge is configured. Selecting it sends the chosen project context and source documents to the provider. Supplier lookup uses the company name and trade. Check extracted data, measurement units, scale and source references before pricing. The local assistant can export recorded measurements and summaries and create enquiry drafts from trade packages without credentials.

## Tender workflow

Mark a bid as submitted to move it to **Awaiting outcome**. Only **New** and **In progress** count towards current tender value. Record the final outcome and any client letter in the project. Won and lost records appear in Completed projects. Win rate uses decided bids.

**Estimating** exposes three tools: **Schedule of Works**, **Quantity Takeoff** and **Enquiry Management**. Review the schedule and allocate packages before drafting enquiries. Mark an enquiry as sent only after it has actually been issued. Saved measurements, rates, document reviews and submission checks update progress. Progress weights are configurable in `src/features/estimating/work.ts`. Existing progress is retained as a baseline. Enquiry drafts and portal queries are prepared for manual issue.

The workspace uses browser storage on this device. Tender records, assignments, outcome statistics and estimating changes are scoped to the browser origin. Keep using the same address for continued work. The production estimating service, EMS synchronisation, shared accounts and external messaging are not included in this source project.

## Where to make changes

| Area | Source |
| --- | --- |
| Entry point and navigation | `src/main.tsx`, `src/app/App.tsx` |
| Dashboard and calendar | `src/features/dashboard/` |
| Projects, project details and sample project data | `src/features/projects/` |
| Document library | `src/features/library/` |
| Bid Studio, drafts, presentations and case studies | `src/features/bid-studio/` |
| Estimating, quantity takeoff and schedule of works | `src/features/estimating/` |
| Profile and workspace settings | `src/features/account/`, `src/features/settings/` |
| Lazy-loaded charts and global styles | `src/Analytics.tsx`, `src/index.css` |


## Follow a project through the code

1. **Intake and review.** Start in `src/features/projects/TenderIntake.tsx`. The source pack is read in the browser. The review step lets the user check extracted facts before saving a project. `projectData.ts` handles project records. `src/shared/sourceStore.ts` handles document binaries and extracted text in IndexedDB.
2. **Schedule and enquiries.** `EstimatingStudio.tsx` owns the estimating menu and `EstimatingPanels.tsx` selects the workspace. Follow `schedule/ScheduleWorkspace.tsx` for importing, reviewing and splitting rows. `work.ts` stores schedule rows and estimating records by project ID. Its save functions emit `tender-work` so open views refresh after edits.
3. **Enquiry Management.** `enquiry/EnquiryWorkspace.tsx` hosts the reference interface in an iframe. `reference.html` contains the original workflow, `theme.css` applies AutoTender styling and `bridge.js` exchanges project data and actions with the host. Check both sides when changing a message.
4. **Quantity Takeoff.** `QuantityTakeoffWorkspace.tsx` coordinates sheets, tools and saved measurements. `useDrawing.ts` renders the active sheet. `takeoffGeometry.ts` handles measurement and image geometry. Drawing commands are parsed in `takeoffCommands.ts` and executed against the active sheet. Preserve sheet IDs and coordinate units when changing saved traces.
5. **Assistants.** `src/shared/Assistant.tsx` is the large project prompt. `src/shared/ModuleChat.tsx` owns the tool chat button, dock, input and conversation. Quantity Takeoff passes its own reply handler to the shared component. Bid Writing uses its own Copilot in `BidStudio.tsx`.
6. **Server boundary.** `src/shared/ai.ts` is the client for `/api/tender-ai/`. `server/ai.mjs` supplies the middleware used by both Vite and the release server. Local scan OCR uses `server/ocr.mjs` and the Windows helper. Bundled PDF.js assets and their licence are in `public/vendor/pdfjs/`.

### Check a release in the browser

Open Dashboard, select a project, then enter Estimating. Open Schedule of Works, review a row and open Enquiry Management. Return to Estimating and open Quantity Takeoff in the Northbridge sample project. The drawing starts at 75% with Wall selected. Open AI chat, send `Zoom to 150%` and check the sheet zoom. Close the chat and return to the project overview. Use a separate browser profile for test imports and sample measurements.
