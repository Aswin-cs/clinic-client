# CarePlus Clinic Desk — Frontend

Next.js (App Router) frontend for **CarePlus / Arogya Dental & Medical Clinic**, styled with a clean teal Material Design 3 system and `lucide-react` icons.

## Pages & Routes

| Route | Description |
| :--- | :--- |
| `/` | Clean bento grid clinic command hub with live queue metrics, quick `Start Consult` shortcut, doctors on duty, and links to all modules. |
| `/login` | Staff authentication (`ADMIN`, `DOCTOR`, `RECEPTIONIST`) with dedicated authenticated status screen and logout. |
| `/booking` | Walk-in & phone booking with debounced paginated phone lookup, OTP verification, up to 4 family member profiles (including single-row ABO + Rh blood group toggle, allergies & chronic conditions), and live queue. |
| `/queue` | Today's queue board with status filter chips, consultation progression, and billing side sheet. |
| `/patients` | Patients directory with search, `All` / `By Family` / `Partial Payment` filters, and `/patients/[id]` clinical history & billing ledger. |
| `/billing` | Single-column Medical Invoice / Bill Sheet & e-Rx builder powered by the `Medicine` catalog: searchable paginated patient/appointment picker, vitals & live BMI, debounced paginated medicine search, schedule frequency chips, and itemized INR billing saving to both `VisitRecord` and `Bill`. |
| `/assistant` | Protected, strictly read-only Gemini AI workspace with two-pane context panel, debounced paginated `@`-mention patient search, structured `chatRouterSchema` result cards (`Bill`, `Appointment`, `Patient`, `Doctor`, `VisitRecord`, `Medicine`), clickable follow-up prompts, custom orbital loading indicator, and Web Audio completion chime with mute toggle. |
| `/print/[id]` | Printable A4 tax invoice receipt with direct client-side PDF download. |

## Keyboard Shortcuts

- `Alt + 1` → `/booking`
- `Alt + 2` → `/queue`
- `Alt + 3` → `/patients`
- `Alt + 4` → `/assistant`
- `Alt + 5` → `/billing`
- `Alt + L` → `/login`
- `?` → Toggle Keyboard Shortcuts modal

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment (optional):**
   Create `.env.local` in `client/` if your backend runs on a non-default URL:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:5000/api
   ```

3. **Run development server:**
   ```bash
   npm run dev
   ```

4. **Lint:**
   ```bash
   npm run lint
   ```
