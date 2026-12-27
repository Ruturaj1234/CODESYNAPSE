from firebase_admin import auth, firestore
from fastapi import HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

security = HTTPBearer()


def get_firestore():
    return firestore.client()


async def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verify Firebase ID token and return decoded token."""
    token = credentials.credentials
    try:
        decoded = auth.verify_id_token(token)
        return decoded
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid authentication token: {str(e)}")


async def verify_role(required_role: str):
    """Return a dependency that checks the user's role from Firestore."""
    async def checker(decoded_token: dict = Depends(verify_token)):
        db = get_firestore()
        uid = decoded_token["uid"]
        doc = db.collection("users").document(uid).get()
        if not doc.exists:
            raise HTTPException(status_code=403, detail="User not found")
        user_data = doc.to_dict()
        role = user_data.get("role", "student")
        if role != required_role:
            raise HTTPException(status_code=403, detail=f"Requires {required_role} role")
        decoded_token["role"] = role
        return decoded_token
    return checker


def require_admin():
    return verify_role("admin")


def require_instructor():
    async def checker(decoded_token: dict = Depends(verify_token)):
        db = get_firestore()
        uid = decoded_token["uid"]
        doc = db.collection("users").document(uid).get()
        if not doc.exists:
            raise HTTPException(status_code=403, detail="User not found")
        user_data = doc.to_dict()
        role = user_data.get("role", "student")
        if role not in ("instructor", "admin"):
            raise HTTPException(status_code=403, detail="Requires instructor or admin role")
        decoded_token["role"] = role
        return decoded_token
    return checker
