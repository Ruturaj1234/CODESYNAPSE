from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import firebase_admin
from firebase_admin import credentials, auth, firestore
import os
import threading
import subprocess

from config import settings
from routes import execution, ai_tutor, users, courses, assignments, admin as admin_router


# ── Firebase initialisation ────────────────────────────────────────────────

def init_firebase():
    if not firebase_admin._apps:
        sa_path = settings.firebase_service_account_path
        if os.path.exists(sa_path):
            cred = credentials.Certificate(sa_path)
            firebase_admin.initialize_app(cred)
        else:
            firebase_admin.initialize_app()


def ensure_admin_account():
    """
    Idempotently create/fix the admin account from .env on every startup.
    This means you never need to touch Firebase Console manually.
    """
    try:
        email    = settings.admin_email
        password = settings.admin_password
        name     = settings.admin_name

        try:
            fb_user = auth.get_user_by_email(email)
            uid = fb_user.uid
        except auth.UserNotFoundError:
            fb_user = auth.create_user(email=email, password=password, display_name=name)
            uid = fb_user.uid

        db = firestore.client()
        doc_ref = db.collection("users").document(uid)
        doc = doc_ref.get()
        if not doc.exists:
            doc_ref.set({
                "uid": uid, "email": email, "name": name,
                "role": "admin", "status": "active",
                "createdAt": firestore.SERVER_TIMESTAMP,
                "progress": {},
            })
        else:
            doc_ref.update({"role": "admin", "status": "active"})

        print(f"[CodeSynapse] Admin account ready: {email}")
    except Exception as e:
        print(f"[CodeSynapse] Admin init warning: {e}")


def prepull_execution_images():
    """
    Download any missing execution images in the background at startup so the
    first student compile never pays the download inside a request timeout.
    """
    images = ("python:3.11-slim", "gcc:13", "eclipse-temurin:17-jdk-jammy")
    def _worker():
        for image in images:
            try:
                present = subprocess.run(
                    ["docker", "image", "inspect", image],
                    capture_output=True, timeout=30,
                )
                if present.returncode == 0:
                    continue
                print(f"[CodeSynapse] Pulling execution image {image} ...")
                subprocess.run(["docker", "pull", image], capture_output=True, timeout=1200)
            except Exception as e:
                print(f"[CodeSynapse] Image pre-pull skipped for {image}: {e}")
    threading.Thread(target=_worker, daemon=True).start()


init_firebase()
ensure_admin_account()
prepull_execution_images()

# ── App ────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="CodeSynapse API",
    description="Backend API for CodeSynapse – Interactive Programming Education Platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(execution.router,     prefix="/api/execution",   tags=["Code Execution"])
app.include_router(ai_tutor.router,      prefix="/api/ai",          tags=["AI Tutor"])
app.include_router(users.router,         prefix="/api/users",       tags=["Users"])
app.include_router(courses.router,       prefix="/api/courses",     tags=["Courses"])
app.include_router(assignments.router,   prefix="/api/assignments", tags=["Assignments"])
app.include_router(admin_router.router,  prefix="/api/admin",       tags=["Admin"])


@app.get("/")
async def root():
    return {"message": "CodeSynapse API is running", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "error": str(exc)},
    )
