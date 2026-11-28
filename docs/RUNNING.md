# Running, Testing & Deploying Rooting

This guide covers how to run **Rooting** (Backend API, Web App, and React Native Mobile App for Android & iOS) in **Development**, **Testing**, and **Production/Runtime** modes.

---

## 1. Prerequisites & Initial Setup

- **Node.js** `v22.13+` LTS (required by Expo SDK 58 for `mobile/`; `server/` and `client/` also run on `v20+`) and **npm** `v9+`
- For native mobile testing:
  - **iOS Simulator**: macOS with Xcode installed
  - **Android Emulator**: Android Studio with an AVD configured
  - **Physical Device (Android / iOS)**: **Expo Go (SDK 58)** app installed on your phone/tablet (same Wi-Fi network as your machine)

### Install Dependencies & Initialize Database

From the repository root (`/Users/deepakdubey/Projects/rooting`):

```bash
# 1. Install dependencies for server, client, and mobile
npm run install:all

# 2. Configure server environment
cp server/.env.example server/.env

# 3. Push Prisma schema to SQLite and generate Prisma Client
npm run db:push
npm run db:generate

# 4. (Optional) Seed sample data
npm run db:seed
```

> [!NOTE]
> If your global npm cache hits a permission error on macOS, pass a temporary cache path:
> `npm install --cache /tmp/npm-cache-rooting --prefix mobile`

---

## 2. Development Mode

Run each component in its own terminal from the project root:

### A. Backend API (`server/`)
```bash
npm run dev:server
```
- Runs on **`http://localhost:4000`** (`0.0.0.0:4000`) with hot reload (`tsx watch`).
- API base URL: `http://127.0.0.1:4000/api`
- Health endpoint: `http://127.0.0.1:4000/health`

#### Backend Debug Mode (VS Code)
Start the server with the Node inspector on port `9229`:
```bash
node --inspect=9229 server/node_modules/.bin/tsx watch server/src/index.ts
```
Then in VS Code (`Cmd+Shift+D`), select **`Debug Server (Attach)`** or **`🚀 Full Stack Debug`** from [launch.json](file:///Users/deepakdubey/Projects/rooting/.vscode/launch.json).

---

### B. Web Frontend (`client/`)
```bash
npm run dev:client
```
- Runs on **`http://localhost:5173`** (Desktop & Mobile Browser) with Vite HMR.
- Proxies `/api` and `/socket.io` requests to `http://127.0.0.1:4000`.
- Also accessible on your local network at `http://<YOUR_LAN_IP>:5173` for testing on a phone's browser.

---

### C. Mobile App (`mobile/` — Android & iOS via Expo)

Make sure the **Backend API (`npm run dev:server`) is running first**.

```bash
npm run dev:mobile
```

Choose your target from the Expo CLI menu (or pass the flag directly):

| Target | Command | API URL Used |
|---|---|---|
| **iOS Simulator** (macOS) | `npm run ios --prefix mobile` (or press `i`) | `http://localhost:4000/api` |
| **Android Emulator** | `npm run android --prefix mobile` (or press `a`) | `http://10.0.2.2:4000/api` |
| **Physical Phone / Tablet (Expo Go 58)** | Scan QR code in Expo Go | Auto-detected LAN IP (`http://<LAN_IP>:4000/api`) or `EXPO_PUBLIC_API_URL` |
| **Expo Web Preview** | `npm run web --prefix mobile` (or press `w`) | `http://localhost:4000/api` |

#### Running on a Physical Android / iOS Device (Expo Go)
When you scan the QR code in Expo Go on the same Wi-Fi network, [mobile/src/services/api.ts](file:///Users/deepakdubey/Projects/rooting/mobile/src/services/api.ts) automatically detects your computer's LAN IP from Expo (`Constants.expoConfig?.hostUri`) and connects to `http://<YOUR_LAN_IP>:4000/api` (including Socket.IO real-time notifications).

If your network blocks auto-detection or you want to override the URL manually, find your computer's LAN IP:

```bash
# macOS
ipconfig getifaddr en0
```

Then start Expo with `EXPO_PUBLIC_API_URL` and a clean cache:

```bash
EXPO_PUBLIC_API_URL="http://192.168.1.50:4000/api" npx expo start -c --prefix mobile
```

Scan the QR code with:
- **iOS**: Built-in Camera app → opens in Expo Go
- **Android**: Expo Go app → **Scan QR code**

---

## 3. Testing & Verification

### A. Type Checking & Build Checks
Run TypeScript checks and production builds across all three apps:

```bash
# Server TypeScript build
npm run build:server

# Web client TypeScript + Vite build
npm run build:client

# Mobile app TypeScript check
npm run typecheck --prefix mobile
```

### B. Backend API Smoke Tests
With `dev:server` running on port `4000`:

```bash
# 1. Health check
curl -s http://127.0.0.1:4000/health

# 2. Progressive login email check
curl -s -X POST http://127.0.0.1:4000/api/auth/check-email \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}'

# 3. Register a new user (automatically creates linked Member)
curl -s -X POST http://127.0.0.1:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"password123","name":"Alice Kumar"}'
```

### C. Manual End-to-End Test Checklist (Web & Mobile)
1. **Progressive Login & Registration**:
   - Open app → enter unknown email → **Continue** → *"We couldn't find an account"* → **Create Profile** → verify you land directly in Home with your own Member created.
   - Log out → enter the same email → **Continue** → verify Password prompt appears → **Log In**.
2. **Member Ownership & Linking**:
   - Add a **Father** or **Brother** member (unlinked: `Linked to application user: No`).
   - Register a second user account for Brother, connect both users as **Family**, then link the existing Brother member to Brother's user email (verify `Owner` stays the original user and no duplicate member is created).
3. **Tree Navigation & Level Controls**:
   - On Home / Family Tree, click **`<`** (up) and **`>`** (down) controls to scroll/expand generations without limit.
   - Click any person in the tree to focus on their profile.
4. **Connections (Family vs Friends), Edit Permissions & Notifications**:
   - Add a **Friend** connection → verify they appear under **Friends** and not in the family tree.
   - Set a member's visibility to **Private** → verify connected family users cannot see or edit that member when viewing your tree.
   - Toggle **Allow editing my non-private members** on an accepted connection → verify the authorized user sees the **Edit** button on `PUBLIC` and `CONNECTIONS` members (and `PRIVATE` members remain read-only/hidden).
   - Send a connection or relationship request from Web → verify the Mobile notification bell badge and live banner appear in real time.
5. **Delete Member & Connection**:
   - Delete a member you created → verify all parent/spouse links referencing that member are cleaned up.

---

## 4. Production / Runtime Mode

### A. Environment Variables (`server/.env`)
```env
PORT=4000
NODE_ENV=production
JWT_SECRET=replace_with_a_strong_random_secret
DATABASE_URL="file:./dev.db"
# Or PostgreSQL:
# DATABASE_URL="postgresql://user:password@host:5432/rooting?sslmode=require"
CLIENT_ORIGIN=https://your-web-domain.com
MATCH_THRESHOLD=0.85
```

### B. Build & Start Backend + Web
```bash
# 1. Build both server and web client
npm run build

# 2. Start compiled backend (runs dist/index.js)
npm start --prefix server

# 3. Preview or serve compiled web client (client/dist)
npm run preview --prefix client
```

For production deployments, serve `client/dist/` via Nginx, Vercel, or Netlify and configure `/api` and `/socket.io` reverse proxy rules to the Node backend on `PORT` (`4000`).

---

## 5. Troubleshooting

| Issue | Cause | Fix |
|---|---|---|
| `Prisma P1008` timeout on write | **DB Browser for SQLite** has `dev.db` locked | Close DB Browser (or click **Write/Revert Changes**) |
| `Registration failed (HTTP 500)` via `localhost:5173` | Backend not running or proxy blocked | Ensure `dev:server` is running on port `4000` |
| Physical device gets `10.0.2.2:4000` error | Stale Metro cache or `EXPO_PUBLIC_API_URL` override | Run `npx expo start -c` in `mobile/` or set `EXPO_PUBLIC_API_URL=http://<LAN_IP>:4000/api` |
| Expo Go SDK version mismatch | Phone has newer Expo Go than project | Ensure `mobile/` is on Expo SDK 58 (`npm run install:all` and `npx expo start -c`) |
| VS Code shows stale `'member' does not exist` | Cached Prisma types in TS Server | Run **`Cmd+Shift+P` → `TypeScript: Restart TS Server`** |
