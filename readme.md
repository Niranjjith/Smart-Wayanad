# Smart Wayanad

Smart Wayanad is a civic-support platform for citizens and administrators in Wayanad District. It combines a Flutter mobile app, a React admin dashboard, and a Node.js REST API with real-time updates.

## Features

- Emergency SOS alerts with location and status tracking
- Bus routes and sub-route details
- Hospitals, clinics, taxi stands, and helplines
- Weather and climate information
- Lost-and-found and waste collection information
- English and Malayalam mobile interfaces
- Dark mode and offline-oriented local caching
- Real-time dashboard updates through Socket.IO
- Role-based administration and civic-assistant activity logs

## Project Structure

```text
Smart-Wayanad/
├── flutter_app/       # Flutter citizen mobile application
├── admin-dashboard/   # React and Vite administration dashboard
├── backend/           # Express REST API and Socket.IO server
└── readme.md
```

## Technology

| Component | Technology |
| --- | --- |
| Mobile app | Flutter, Dart, Provider |
| Admin dashboard | React, Vite, Material UI |
| Backend | Node.js, Express, Socket.IO |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |

## Prerequisites

- Node.js 18 or newer
- npm
- MongoDB 6 or newer, local or hosted
- Flutter SDK 3 or newer
- Dart 3

## Local Setup

### 1. Start MongoDB

Use a local MongoDB instance or a hosted MongoDB Atlas cluster.

For a local Docker instance:

```bash
docker run --name smart-wayanad-mongodb -p 27017:27017 -d mongo
```

### 2. Configure and start the backend

```bash
cd backend
npm install
npm start
```

Create `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/smartwayanad
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-a-strong-password
ADMIN_FORCE_RESET=false
```

Use strong, unique values for local credentials and JWT secrets. Never commit real credentials.

The API runs at `http://localhost:5000`; its routes are served under `/api`.
The administrator profile API is served under `/api/admin/profile` and requires
the administrator JWT: `GET` and `PUT /profile`, `PUT /profile/preferences`,
`POST /profile/photo` (JPEG/PNG/WebP, 3 MB maximum), and
`PUT /profile/password`. Password changes invalidate older administrator tokens.

The administrator Settings API also requires the administrator JWT:

- `GET /api/admin/settings` returns persisted general and Cortex settings.
- `PUT /api/admin/settings/general` saves district and dashboard defaults.
- `POST /api/admin/settings/general/reset` restores general defaults.
- `PUT /api/admin/settings/cortex` validates and saves the active Ollama/RAG/vision configuration.
- `GET /api/admin/settings/status` returns MongoDB, Ollama and Socket.IO status without credentials.
- `GET /api/admin/settings/users` returns a sanitized administrator directory.
- `GET /api/admin/settings/audit` returns bounded, read-only administrator activity.

System settings are stored in the MongoDB `SystemSettings` collection; administrator
appearance settings are stored with each `Admin` account. Cortex model selections
are checked against models returned by the existing server-configured Ollama URL.
Role editing, backups/restores, 2FA, session inventory and outbound email/push/SMS
delivery are not implemented and are intentionally unavailable in the Settings UI.

### 3. Start the admin dashboard

```bash
cd admin-dashboard
npm install
npm run dev
```

Open the address printed by Vite, normally `http://localhost:5173`.

To use a different API URL, create `admin-dashboard/.env.local`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Do not include a trailing slash.

### 4. Start the Flutter app

```bash
cd flutter_app
flutter pub get
flutter run
```

Before running on a physical device, update `_mobileBase` in `flutter_app/lib/services/api_service.dart` with the computer's LAN IP address:

```dart
static const _mobileBase = "http://YOUR_LAN_IP:5000/api";
```

The app selects `http://localhost:5000/api` for desktop platforms.

## Main API Routes

| Area | Route prefix |
| --- | --- |
| Authentication | `/api/auth` |
| Users | `/api/users` |
| Administration | `/api/admin` |
| Bus routes | `/api/bus` |
| Locations | `/api/location` |
| Help alerts | `/api/help` |
| Climate | `/api/climate` |
| Civic assistant | `/api/chatbot` |
| Chat | `/api/chat` |
| Analytics | `/api/analytics` |
| Waste collection | `/api/waste` |
| Lost and found | `/api/lost-found` |

Example:

```bash
curl http://localhost:5000/api/bus
```

## Available Scripts

### Backend

```bash
npm start
npm run dev
npm run fix:clean
```

### Admin dashboard

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

### Flutter app

```bash
flutter pub get
flutter run
flutter test
flutter analyze
```

## Screenshots

### Admin Dashboard

![Admin dashboard](backend/Screenshots/admin%20page.png)

### System Overview

![Smart Wayanad screenshot](backend/Screenshots/Screenshot%202025-12-03%20112431.png)

### Data Flow

![Data flow diagram](backend/Screenshots/Dfd%20diagram.png)

### Database Relationships

![Entity relationship diagram](backend/Screenshots/ER%20diagram.png)

## Development Notes

- Keep MongoDB running before starting the backend.
- Restart the backend after changing `.env`.
- Restart Vite after changing `VITE_API_BASE_URL`.
- The Flutter app uses platform-specific API hosts; update both values when deploying.
- Uploaded files are served from the backend `/uploads` path.
- Use HTTPS and secure environment variables in production.

## Contributing

1. Create a focused feature branch.
2. Keep changes consistent with the existing component structure.
3. Run the relevant tests, lint, build, or analyzer.
4. Do not commit `.env` files, credentials, generated build output, or dependencies.

## Cortex AI upgrade
See [CORTEX_SETUP.md](CORTEX_SETUP.md) for local Llama setup and limitations.
