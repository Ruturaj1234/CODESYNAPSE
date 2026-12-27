"""
Admin authentication and management routes.

/api/admin/init     — idempotently creates the admin Firebase account from .env credentials
/api/admin/login    — validates credentials, returns a custom Firebase token
/api/admin/users    — full user list with instructor details
/api/admin/approve  — approve / reject / hold / deactivate any instructor
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from firebase_admin import auth, firestore
import datetime

from config import settings
from services.firebase_service import verify_token, get_firestore

router = APIRouter()


# ── helpers ────────────────────────────────────────────────────────────────

def _require_admin(user: dict):
    db = get_firestore()
    doc = db.collection("users").document(user["uid"]).get()
    if not doc.exists or doc.to_dict().get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    return doc.to_dict()


# ── models ─────────────────────────────────────────────────────────────────

class AdminLoginRequest(BaseModel):
    email: str
    password: str


class ApprovalRequest(BaseModel):
    uid: str
    action: str          # approve | reject | hold | deactivate | activate
    reason: Optional[str] = None


# ── routes ─────────────────────────────────────────────────────────────────

@router.post("/init")
async def init_admin():
    """
    Idempotently create the admin account in Firebase Auth + Firestore.
    Call this once on first deploy. Safe to call multiple times.
    """
    email    = settings.admin_email
    password = settings.admin_password
    name     = settings.admin_name

    db = get_firestore()

    # Try to get existing Firebase Auth user
    try:
        fb_user = auth.get_user_by_email(email)
        uid = fb_user.uid
    except auth.UserNotFoundError:
        fb_user = auth.create_user(email=email, password=password, display_name=name)
        uid = fb_user.uid

    # Upsert Firestore document
    doc_ref = db.collection("users").document(uid)
    doc = doc_ref.get()
    if not doc.exists:
        doc_ref.set({
            "uid":       uid,
            "email":     email,
            "name":      name,
            "role":      "admin",
            "status":    "active",
            "createdAt": firestore.SERVER_TIMESTAMP,
            "progress":  {},
        })
    else:
        # Ensure role/status are correct even if doc already exists
        doc_ref.update({"role": "admin", "status": "active"})

    return {"message": "Admin account ready", "email": email, "uid": uid}


@router.post("/login")
async def admin_login(body: AdminLoginRequest):
    """
    Validate admin credentials against .env values.
    Returns a Firebase custom token the frontend exchanges for an ID token.
    """
    if (body.email != settings.admin_email or
            body.password != settings.admin_password):
        raise HTTPException(status_code=401, detail="Invalid admin credentials.")

    # Look up the Firebase UID for the admin email
    try:
        fb_user = auth.get_user_by_email(body.email)
    except auth.UserNotFoundError:
        raise HTTPException(status_code=404, detail="Admin account not initialised. Call /api/admin/init first.")

    # Verify Firestore role
    db = get_firestore()
    doc = db.collection("users").document(fb_user.uid).get()
    if not doc.exists or doc.to_dict().get("role") != "admin":
        raise HTTPException(status_code=403, detail="This account does not have admin role.")

    # Issue a custom token so the frontend can sign in via Firebase
    custom_token = auth.create_custom_token(fb_user.uid)
    return {
        "custom_token": custom_token.decode("utf-8") if isinstance(custom_token, bytes) else custom_token,
        "uid":   fb_user.uid,
        "email": body.email,
        "name":  fb_user.display_name or settings.admin_name,
    }


@router.get("/users")
async def list_all_users(user=Depends(verify_token)):
    """Return all users with enriched instructor details."""
    _require_admin(user)
    db = get_firestore()
    docs = db.collection("users").stream()
    users = []
    for d in docs:
        data = d.to_dict()
        # Convert Firestore timestamp to ISO string for JSON serialisation
        if data.get("createdAt") and hasattr(data["createdAt"], "isoformat"):
            data["createdAt"] = data["createdAt"].isoformat()
        if data.get("reviewedAt") and hasattr(data["reviewedAt"], "isoformat"):
            data["reviewedAt"] = data["reviewedAt"].isoformat()
        users.append(data)
    return users


@router.post("/approve")
async def handle_approval(body: ApprovalRequest, user=Depends(verify_token)):
    """
    Approve / reject / hold / activate / deactivate an instructor.

    action values:
      approve    → status = active,     rejectionReason cleared
      reject     → status = rejected,   rejectionReason set
      hold       → status = on_hold,    rejectionReason set (optional)
      deactivate → status = inactive
      activate   → status = active
    """
    _require_admin(user)

    ACTION_STATUS = {
        "approve":    "active",
        "reject":     "rejected",
        "hold":       "on_hold",
        "deactivate": "inactive",
        "activate":   "active",
    }
    if body.action not in ACTION_STATUS:
        raise HTTPException(status_code=400, detail=f"Unknown action: {body.action}")

    new_status = ACTION_STATUS[body.action]

    db = get_firestore()
    target_doc = db.collection("users").document(body.uid).get()
    if not target_doc.exists:
        raise HTTPException(status_code=404, detail="User not found.")

    updates = {
        "status":     new_status,
        "reviewedAt": firestore.SERVER_TIMESTAMP,
        "reviewedBy": user["uid"],
    }
    if body.action == "reject":
        updates["rejectionReason"] = body.reason or "No reason provided."
    elif body.action == "hold":
        updates["holdReason"] = body.reason or ""
    elif body.action in ("approve", "activate"):
        updates["rejectionReason"] = firestore.DELETE_FIELD
        updates["holdReason"]      = firestore.DELETE_FIELD

    db.collection("users").document(body.uid).update(updates)
    return {"message": f"User {body.action}d successfully", "new_status": new_status}


@router.get("/stats")
async def get_stats(user=Depends(verify_token)):
    """Dashboard summary stats."""
    _require_admin(user)
    db = get_firestore()
    docs = list(db.collection("users").stream())
    data = [d.to_dict() for d in docs]

    return {
        "total":        len(data),
        "students":     sum(1 for u in data if u.get("role") == "student"),
        "instructors":  sum(1 for u in data if u.get("role") == "instructor"),
        "admins":       sum(1 for u in data if u.get("role") == "admin"),
        "pending":      sum(1 for u in data if u.get("status") == "pending"),
        "approved":     sum(1 for u in data if u.get("role") == "instructor" and u.get("status") == "active"),
        "rejected":     sum(1 for u in data if u.get("status") == "rejected"),
        "on_hold":      sum(1 for u in data if u.get("status") == "on_hold"),
        "inactive":     sum(1 for u in data if u.get("status") == "inactive"),
    }
