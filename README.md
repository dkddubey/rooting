# Rooting (RootsConnect) 🌳

> **Genealogy-based social network** where users map family trees, link existing family members to application users, discover shared heritage, and connect with family and friends across Web and Mobile.
>
> 📖 **Quick Start & Runbook**: See [docs/RUNNING.md](docs/RUNNING.md) for how to run, test, and deploy **Backend, Web, and Mobile (Android & iOS)**.

---

## 🏛️ System Architecture & Tech Stack

Rooting is built entirely on **100% free and open-source software** (no commercial licenses required):

1. **Web Frontend (`client/`):**
   - **React 18** with **Vite** & **TypeScript**
   - **Tailwind CSS** + **Lucide Icons**
   - **Socket.io Client** for real-time WebSocket notifications
   - Interactive pedigree tree ([PedigreeTree.tsx](client/src/components/PedigreeTree.tsx)) with `<` / `>` generation scroll controls, member privacy (`PUBLIC`, `CONNECTIONS`, `PRIVATE`), user linking, and connection tree viewing/editing
   - Deployable free on Vercel or Netlify

2. **Mobile App (`mobile/`):**
   - **React Native 0.88** + **Expo SDK 58** + **TypeScript** (`@expo/vector-icons`)
   - **Socket.io Client** + foreground/periodic sync for real-time connection, relationship, and match notifications
   - Automatic LAN IP resolution via `expo-constants` for physical devices scanning the Expo Go QR code
   - Full parity with Web: Home & Pedigree tree (`<` / `>` unlimited level navigation), Family member management, Connections (Family/Friends, Discover, Pending, Sent requests, Kinship Explorer, Role linking, Edit permission toggles), and Profile

3. **Backend API (`server/`):**
   - **Node.js** + **Express.js** + **TypeScript**
   - **Socket.io** WebSocket server for instant match alerts, connection requests, and family relationship requests
   - **Prisma ORM** supporting SQLite (`server/prisma/dev.db`) for zero-setup local execution, and PostgreSQL for production
   - JWT authentication with bcrypt password hashing & progressive email-first login/registration
   - Directional connection edit authorization (`requesterCanEdit` / `receiverCanEdit`) for non-private members

4. **Smart Matching Engine (`server/src/services/matchingService.ts`):**
   - **String Similarity:** Jaro-Winkler distance + normalized Levenshtein ratio for names
   - **Phonetic Matching:** American Soundex + Metaphone phonetic rules to catch spelling variations
   - **Birthplace & Year Proximity:** Token overlap analysis with a generational date tolerance window
   - **Automated Background Job:** Scans across trees on member creation or update

5. **Kinship & LCA Traversal Engine (`server/src/services/kinshipService.ts`):**
   - Discovers the **Lowest Common Member (LCA)** between two connected users
   - Calculates generational distances ($d_1$ and $d_2$) and human-readable kinship titles (e.g., *Parent / Child*, *Siblings*, *First Cousins*, *Second Cousins*, etc.)

---

## 📁 Directory Structure

```text
rooting/
├── docs/
│   └── RUNNING.md                 # Dev, test, mobile & production runbook
├── database/
│   ├── schema.sql                 # PostgreSQL DDL reference
│   ├── cte_queries.sql            # Recursive CTEs for tree & LCA traversal
│   ├── seed.sql                   # Sample PostgreSQL seed data
│   └── README.md                  # Supabase, Neon & Docker database guide
├── server/
│   ├── prisma/
│   │   ├── schema.prisma          # Prisma schema (User, Member, Connection, RelationshipRequest, MemberMatch)
│   │   └── seed.ts                # Seeder script
│   └── src/
│       ├── config/                # JWT & environment settings
│       ├── controllers/           # Auth, Member, Match, Connection & Seed controllers
│       ├── middleware/            # JWT auth verification
│       ├── routes/                # Express router modules
│       ├── services/              # matchingService, kinshipService, socketService
│       └── index.ts               # Express + Socket.io entrypoint (0.0.0.0:4000)
├── client/
│   └── src/
│       ├── components/            # HomePage, PedigreeTree, ConnectionsView, ProfilePage, LoginPage, AddMemberModal, KinshipViewerModal, Navbar
│       ├── context/               # AuthContext, SocketContext
│       ├── services/              # REST API client
│       └── App.tsx
├── mobile/
│   └── src/
│       ├── components/            # MemberTreeView, KinshipModal
│       ├── context/               # AuthContext, SocketContext
│       ├── screens/               # LoginScreen, HomeScreen, FamilyScreen, ConnectionsScreen, ProfileScreen
│       ├── services/              # REST API client (auto LAN IP detection for Expo Go)
│       └── App.tsx
└── package.json                   # Root monorepo workspace scripts
```

---

## 🚀 Quickstart Guide

### 1. Prerequisites
- **Node.js `v22.13+` LTS** (required for Expo SDK 58 in `mobile/`) and **npm `v9+`**

### 2. Install Dependencies & Initialize Database
```bash
npm run install:all
cp server/.env.example server/.env
npm run db:push
npm run db:generate
npm run db:seed
```

### 3. Run the Development Servers
Open terminals from the repository root:

```bash
# Terminal 1: Backend API & Socket.io (http://localhost:4000)
npm run dev:server

# Terminal 2: Web Client (http://localhost:5173)
npm run dev:client

# Terminal 3: Mobile App (Expo SDK 58)
npm run dev:mobile
```

See [docs/RUNNING.md](docs/RUNNING.md) for physical phone/tablet QR setup, API smoke tests, and production builds.

---

## 📡 REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/check-email` | Check if an email is already registered (progressive login) |
| `POST` | `/api/auth/register` | Register a new user account & create their linked `Member` |
| `POST` | `/api/auth/login` | Sign in & receive JWT token |
| `GET` | `/api/auth/me` | Fetch authenticated user profile |
| `PUT` | `/api/auth/profile` | Update user profile & parent/spouse references |
| `GET` | `/api/members` | List all members owned by current user |
| `GET` | `/api/members/tree` | Hierarchical tree graph (`nodes`, `edges`, `canEditTree`) |
| `POST` | `/api/members` | Add member & trigger background matching |
| `PUT` | `/api/members/:id` | Update member (owner or authorized connection for non-private members) |
| `POST` | `/api/members/:id/link-user` | Link an existing member to an application user by email/id |
| `DELETE` | `/api/members/:id` | Remove member (owner only; cleans up relationship references) |
| `GET` | `/api/matches` | List smart member matches & metrics |
| `POST` | `/api/matches/:id/accept` | Accept match & link user family trees |
| `POST` | `/api/matches/:id/dismiss` | Dismiss match proposal |
| `POST` | `/api/matches/scan` | Trigger cross-tree matching scan |
| `GET` | `/api/connections` | List connections (`canEditOther`, `otherCanEditMe`, kinship) |
| `POST` | `/api/connections/request` | Send connection request (`FAMILY` or `FRIEND`) |
| `PUT` | `/api/connections/respond/:id` | Accept or reject connection request |
| `PUT` | `/api/connections/:id/edit-permission` | Grant/revoke permission to edit non-private members |
| `DELETE` | `/api/connections/:id` | Remove or cancel a connection |
| `GET` | `/api/connections/kinship/:otherUserId` | Traverse graph & compute common member hierarchy |
| `GET` | `/api/connections/relationships` | List family relationship requests (`SPOUSE`, `FATHER`, `MOTHER`) |
| `POST` | `/api/connections/relationships` | Send a family relationship request |
| `PUT` | `/api/connections/relationships/:id` | Accept or reject a family relationship request |
| `POST` | `/api/seed/reset-seed` | Reset demo genealogies |

---

## 📄 License
This project is licensed under the **MIT License** — 100% free and open source.
