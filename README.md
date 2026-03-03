# AI Travel Assistant

Production-ready AI Travel Assistant built with React, TypeScript, Vite, and Firebase.

## Phase 1 — Authentication Foundation

- Email/Password signup & login via Firebase Auth
- Auto-created Firestore user document on signup
- Auth state management with React Context + `onAuthStateChanged`
- Protected routes with automatic redirect
- Clean, modular architecture

## Tech Stack

- **React 19** + **TypeScript** (Vite)
- **Firebase Auth** (Email/Password)
- **Cloud Firestore**
- **React Router DOM v7**

## Getting Started

### 1. Install dependencies

```bash
cd ai-travel-assistant
npm install
```

### 2. Configure Firebase

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (or use an existing one).
2. Enable **Authentication → Email/Password** sign-in method.
3. Create a **Cloud Firestore** database.
4. Register a **Web app** under Project Settings and copy the config values.
5. Copy the env template and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your Firebase config values.

### 3. Deploy Firestore Security Rules

Copy the contents of `firestore.rules` to **Firestore → Rules** in the Firebase Console, then publish.

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 5. Build for production

```bash
npm run build
npm run preview
```

## Project Structure

```
src/
  context/
    AuthContext.tsx      # Auth state provider (onAuthStateChanged)
  pages/
    Login.tsx            # Email/password login form
    Signup.tsx           # Email/password registration form
    Dashboard.tsx        # Protected landing page
  routes/
    ProtectedRoute.tsx   # Auth guard wrapper
  services/
    firebase.ts          # Firebase app initialization
    authService.ts       # Modular auth operations
  App.tsx                # Router setup
  main.tsx               # Entry point
  index.css              # Global styles
```

## Firestore Structure

```
users (collection)
  └── {uid} (document)
        ├── email: string
        └── createdAt: Timestamp
```
