# Crash Guard - Product Requirements Document

## Original Problem Statement
Build "Crash Guard" - an AI-powered Vehicle Emergency Response System. A mobile application that monitors vehicles, manages emergencies, receives alerts, and interacts with the Crash Guard ecosystem. The application should feel premium (Tesla/Apple quality) with dark mode, glassmorphism, and smooth animations.

## Architecture
- **Frontend**: React.js with Tailwind CSS (mobile-first responsive web app)
- **Backend**: FastAPI (Python) on port 8001
- **Database**: MongoDB (crashguard)
- **Maps**: Leaflet with CartoDB dark tiles (OpenStreetMap)
- **Auth**: JWT with httpOnly cookies, bcrypt password hashing
- **Real-time**: WebSocket support for live updates
- **Design**: Dark theme (#0A0A0A), Outfit + Manrope fonts, glassmorphism

## User Personas
1. **Vehicle Owner** - Primary user managing vehicles, monitoring trips, receiving crash alerts
2. **Admin** - Platform administrator managing users, analytics, system oversight
3. **Family Member** - Receives alerts and tracks shared vehicles
4. **Fleet Manager** (future) - Manages multiple vehicles and drivers

## Core Requirements
- JWT email/password authentication with brute force protection
- Vehicle registration and management
- Device pairing and health monitoring
- Live vehicle tracking on map
- Crash detection and emergency workflow
- SOS emergency trigger with countdown
- Emergency contacts management
- Trip history and driving score
- Family monitoring with invitations
- Insurance policy and claims management
- Push notification center
- User settings and notification preferences
- Admin dashboard with analytics

## What's Been Implemented (June 19, 2026)

### Phase 1 - MVP (Complete)
- [x] Authentication (login, register, logout, refresh tokens, brute force protection)
- [x] Admin seeding with idempotent setup
- [x] Dashboard with stats, vehicles, trips, driving score, quick actions
- [x] Vehicle management (CRUD)
- [x] Device management with sensor data display
- [x] Live vehicle tracking with Leaflet map and dark tiles
- [x] Crash monitoring and history with detail modal
- [x] Emergency Center (SOS button with countdown, contact management)
- [x] Trip history with stats summary
- [x] Family monitoring with invite system
- [x] Insurance policies and claims
- [x] Notifications center with mark read
- [x] Settings (profile, notification preferences, logout)
- [x] WebSocket support for real-time updates
- [x] Demo data seeding (2 vehicles, 2 devices, 5 trips, 1 crash, notifications, contacts)

### Test Results
- Backend: 29/29 tests passed (100%)
- Frontend: All pages and flows working (100%)

## Prioritized Backlog

### P0 - Critical
- [ ] Password reset flow UI
- [ ] Vehicle location simulation/live updates

### P1 - High Priority
- [ ] Google Maps integration option (abstraction ready)
- [ ] Push notifications via FCM
- [ ] Admin dashboard page with full analytics
- [ ] Real crash simulation with countdown and cancel flow
- [ ] Trip recording (start/end trip from UI)

### P2 - Medium Priority
- [ ] Hospital integration module
- [ ] Subscription/payment management
- [ ] Fleet management features
- [ ] AI driving behavior analysis
- [ ] Geofencing alerts
- [ ] Offline data caching
- [ ] Dark/Light mode toggle
- [ ] Export data functionality
- [ ] Profile image upload

### P3 - Future
- [ ] Native Flutter mobile app
- [ ] Google/Apple social login
- [ ] Biometric authentication
- [ ] Voice call/video call in emergencies
- [ ] OTA firmware updates for devices
- [ ] BLE device pairing simulation
- [ ] Insurance report PDF generation
- [ ] Multi-language support

## Next Tasks
1. Add admin dashboard page with system analytics
2. Implement real-time vehicle location simulation
3. Add trip start/end from UI
4. Build password reset UI flow
5. Add Google Maps abstraction layer
