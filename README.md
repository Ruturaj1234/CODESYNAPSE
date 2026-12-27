# ⚡ CodeSynapse

**Interactive Programming Education Platform** — watch your code come alive.

CodeSynapse is a full-stack web application where students write real programs and see step-by-step animated visualizations of every variable, loop, function call, and data structure operation.

---

## 🏗 Stack

| Layer          | Technology                           |
|----------------|--------------------------------------|
| Frontend       | React 18 + Vite + JSX                |
| Styling        | Tailwind CSS + Framer Motion         |
| Code Editor    | Monaco Editor (@monaco-editor/react) |
| Backend        | Python + FastAPI                     |
| Database       | Firebase Cloud Firestore             |
| Auth           | Firebase Authentication              |
| AI Tutor       | Google Gemini 1.5 Flash              |
| Execution      | Docker containers (GCC, G++, JDK, Python) |
| Visualization  | D3-inspired SVG / Framer Motion      |
| Voice          | Web Speech API (SpeechSynthesis)     |

---

## 📁 Project Structure

```
CodeSynapse/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/        # Navbar, PageLayout
│   │   │   ├── editor/        # Monaco CodeEditor
│   │   │   ├── visualization/ # VisualizationEngine, VariablePanel, CallStackPanel, Timeline
│   │   │   ├── datastructures/ # Array, LinkedList, Stack/Queue, Tree visualizers
│   │   │   ├── ai/            # AiTutorPanel (Gemini + TTS)
│   │   │   └── common/        # LoadingSpinner
│   │   ├── pages/             # All page components
│   │   ├── services/          # firebase.js, api.js (Axios)
│   │   ├── context/           # AuthContext, ThemeContext
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   ├── tailwind.config.js
│   └── .env.example
│
├── backend/
│   ├── main.py                # FastAPI app + Firebase init
│   ├── config.py              # Pydantic settings
│   ├── routes/
│   │   ├── execution.py       # /api/execution/run
│   │   ├── ai_tutor.py        # /api/ai/*
│   │   ├── users.py           # /api/users/*
│   │   ├── courses.py         # /api/courses/*
│   │   └── assignments.py     # /api/assignments/*
│   ├── services/
│   │   ├── firebase_service.py  # Token verification, role checks
│   │   └── gemini_service.py    # All Gemini API calls
│   ├── execution/
│   │   ├── runner.py          # Docker-based secure execution
│   │   └── tracer.py          # Python step tracer + trace normalizer
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
│
├── docker-compose.yml
└── README.md
```

---

## 🚀 Setup

### Prerequisites

- Node.js 18+ and npm
- Python 3.11+
- Docker Desktop (required for code execution)
- Firebase project
- Google Gemini API key

---

### 1. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project
3. Enable **Authentication** → Email/Password
4. Enable **Cloud Firestore** (start in test mode, then apply security rules)
5. Go to Project Settings → Service Accounts → **Generate new private key**
6. Save the JSON file as `backend/firebase-service-account.json`
7. Copy your web app's Firebase config keys

#### Firestore Security Rules (paste in Firebase Console)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth.uid == userId;
    }
    match /courses/{courseId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null;
    }
    match /courses/{courseId}/lessons/{lessonId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null;
    }
    match /enrollments/{doc} {
      allow read, write: if request.auth != null;
    }
    match /assignments/{doc} {
      allow read, write: if request.auth != null;
    }
    match /submissions/{doc} {
      allow read, write: if request.auth != null;
    }
    match /quizzes/{doc} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

### 2. Backend Setup

```bash
cd backend

# Copy env template
cp .env.example .env

# Edit .env — add your keys:
# GEMINI_API_KEY=your_key
# FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json

# Create virtual environment
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the server
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.
Interactive docs: `http://localhost:8000/docs`

---

### 3. Frontend Setup

```bash
cd frontend

# Copy env template
cp .env.example .env

# Edit .env — paste your Firebase web config values:
# VITE_FIREBASE_API_KEY=...
# VITE_FIREBASE_AUTH_DOMAIN=...
# (etc.)
# VITE_API_URL=http://localhost:8000

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will run at `http://localhost:5173`.

---

### 4. Docker Code Execution Images (pull once)

The backend spawns these Docker images to execute user code:

```bash
docker pull python:3.11-slim
docker pull gcc:13
docker pull eclipse-temurin:17-jdk-jammy
```

---

### 5. Creating the Admin Account

There is no public admin registration. To promote a user to admin:

1. Register a normal student account via the UI
2. Open Firebase Console → Firestore → `users` collection
3. Find the document for your account
4. Change `role` to `"admin"` manually
5. Reload the app — you'll be redirected to the Admin Dashboard

---

## 🧩 Key Features

### Code Execution & Visualization (Python — full trace)

1. Write Python code in Monaco Editor
2. Click **Run**
3. The backend executes it inside a Docker container using `sys.settrace`
4. Every line, variable change, function call, and return is recorded
5. The frontend renders animated variable cards, call stack frames, and a timeline
6. Use Step Back / Step Forward / Play to explore execution

### Code Execution (C, C++, Java — output only)

Compile and run with actual compilers (GCC, G++, JDK) inside Docker.
Full step tracing for C/C++/Java requires GDB integration (planned enhancement).

### AI Tutor

- Powered by Gemini 1.5 Flash
- English, Hindi, Marathi
- Text + voice (Web Speech API)
- Context-aware: sends your current code to Gemini
- Quick actions: Explain Code, Explain Error, concept questions

### Data Structure Lab

Fully interactive visualizations:
- **Array**: insert, delete, linear search, bubble sort
- **Linked List**: insert head/tail, delete, search
- **Stack**: push, pop, peek (LIFO)
- **Queue**: enqueue, dequeue, peek (FIFO)
- **Binary Search Tree**: insert, inorder, preorder traversal

---

## ⚠️ Known Limitations

| Limitation | Detail |
|------------|--------|
| Step tracing | Full step-by-step visualization only works for Python. C/C++/Java show output only. GDB-based tracing is a planned enhancement. |
| Execution security | Docker-based isolation with network=none, memory limits, pid limits. Not a full sandbox — do not expose to public internet without additional hardening. |
| Voice (TTS) | Uses browser's built-in Web Speech API. Voice availability depends on the user's OS and browser. |
| Firebase rules | Use test-mode rules during development only. Harden rules before production. |
| Gemini API | Requires a valid API key. Requests may fail on free-tier rate limits. |

---

## 📄 Environment Variables

### Backend `.env`

| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Google Gemini API key |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Path to Firebase Admin SDK JSON |
| `DOCKER_TIMEOUT` | Max execution time in seconds (default: 15) |
| `DOCKER_MEM_LIMIT` | Container memory limit (default: 128m) |
| `CORS_ORIGINS` | Comma-separated allowed origins |

### Frontend `.env`

All variables are `VITE_FIREBASE_*` from your Firebase web config, plus `VITE_API_URL`.

---

## 🔐 Security Notes

- Gemini API key is **never** sent to the frontend. All AI calls go through FastAPI.
- Firebase ID tokens are verified server-side on every protected endpoint.
- Code execution uses Docker with `--network=none`, memory/CPU limits, PID limits, and read-only filesystem.
- Admin role can only be assigned via Firebase Console or by another admin — not through public registration.

---

## 🤝 Roles

| Role | Access |
|------|--------|
| Student | Dashboard, Playground, Courses, DS Lab, AI Tutor |
| Instructor | Student access + create courses, lessons, assignments, quizzes |
| Admin | All access + user management, role/status control |

Instructor accounts start as `pending` and require admin approval.
