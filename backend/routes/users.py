from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from firebase_admin import auth, firestore

from services.firebase_service import verify_token, get_firestore

router = APIRouter()


class CreateUserRequest(BaseModel):
    uid: str
    email: str
    name: str
    role: str = "student"  # student | instructor | admin


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None


@router.post("/create")
async def create_user(body: CreateUserRequest, user=Depends(verify_token)):
    """Create or update a user document in Firestore after Firebase Auth registration."""
    if user["uid"] != body.uid:
        raise HTTPException(status_code=403, detail="Cannot create user for different UID.")

    db = get_firestore()
    # Prevent self-assignment of admin role
    role = body.role if body.role in ("student", "instructor") else "student"
    # Instructors start as pending until admin approves
    status = "pending" if role == "instructor" else "active"

    db.collection("users").document(body.uid).set({
        "uid": body.uid,
        "email": body.email,
        "name": body.name,
        "role": role,
        "status": status,
        "createdAt": firestore.SERVER_TIMESTAMP,
        "progress": {},
    })
    return {"message": "User created", "role": role, "status": status}


@router.get("/me")
async def get_me(user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("users").document(user["uid"]).get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="User not found")
    return doc.to_dict()


@router.put("/me")
async def update_profile(body: UpdateProfileRequest, user=Depends(verify_token)):
    db = get_firestore()
    updates = {k: v for k, v in body.dict().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update.")
    db.collection("users").document(user["uid"]).update(updates)
    return {"message": "Profile updated"}


@router.get("/all")
async def list_users(user=Depends(verify_token)):
    """Admin only: list all users."""
    db = get_firestore()
    caller = db.collection("users").document(user["uid"]).get()
    if not caller.exists or caller.to_dict().get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    docs = db.collection("users").stream()
    return [d.to_dict() for d in docs]


@router.put("/{uid}/role")
async def set_role(uid: str, role: str, user=Depends(verify_token)):
    """Admin only: change a user's role."""
    db = get_firestore()
    caller = db.collection("users").document(user["uid"]).get()
    if not caller.exists or caller.to_dict().get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    if role not in ("student", "instructor", "admin"):
        raise HTTPException(status_code=400, detail="Invalid role.")
    db.collection("users").document(uid).update({"role": role, "status": "active"})
    return {"message": f"Role updated to {role}"}


@router.put("/{uid}/status")
async def set_status(uid: str, status: str, user=Depends(verify_token)):
    """Admin only: change a user's status."""
    db = get_firestore()
    caller = db.collection("users").document(user["uid"]).get()
    if not caller.exists or caller.to_dict().get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    if status not in ("active", "inactive", "pending", "rejected", "on_hold"):
        raise HTTPException(status_code=400, detail="Invalid status.")
    db.collection("users").document(uid).update({"status": status})
    return {"message": f"Status updated to {status}"}


@router.get("/status/check")
async def check_my_status(user=Depends(verify_token)):
    """Return the caller's current status and any rejection reason."""
    db = get_firestore()
    doc = db.collection("users").document(user["uid"]).get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="User not found")
    data = doc.to_dict()
    return {
        "status":          data.get("status", "active"),
        "role":            data.get("role", "student"),
        "rejectionReason": data.get("rejectionReason"),
        "holdReason":      data.get("holdReason"),
    }
