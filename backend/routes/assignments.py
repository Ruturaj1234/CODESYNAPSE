from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List
from firebase_admin import firestore
import uuid

from services.firebase_service import verify_token, get_firestore

router = APIRouter()


class AssignmentModel(BaseModel):
    title: str
    description: str
    course_id: str
    language: str
    starter_code: str = ""
    test_cases: List[dict] = []
    due_date: Optional[str] = None


class SubmissionModel(BaseModel):
    assignment_id: str
    code: str = Field(..., max_length=20_000)
    language: str


class QuizModel(BaseModel):
    title: str
    course_id: str
    questions: List[dict]  # [{question, options, correct_index, explanation}]


@router.get("/course/{course_id}")
async def list_assignments(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    docs = db.collection("assignments").where("course_id", "==", course_id).stream()
    return [{"id": d.id, **d.to_dict()} for d in docs]


@router.post("/")
async def create_assignment(body: AssignmentModel, user=Depends(verify_token)):
    db = get_firestore()
    caller = db.collection("users").document(user["uid"]).get()
    if not caller.exists or caller.to_dict().get("role") not in ("instructor", "admin"):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    aid = str(uuid.uuid4())
    db.collection("assignments").document(aid).set({
        **body.dict(),
        "instructorId": user["uid"],
        "createdAt": firestore.SERVER_TIMESTAMP,
    })
    return {"id": aid, "message": "Assignment created"}


@router.post("/submit")
async def submit_assignment(body: SubmissionModel, user=Depends(verify_token)):
    db = get_firestore()
    sid = str(uuid.uuid4())
    db.collection("submissions").document(sid).set({
        **body.dict(),
        "userId": user["uid"],
        "submittedAt": firestore.SERVER_TIMESTAMP,
        "status": "submitted",
        "grade": None,
        "feedback": None,
    })
    return {"id": sid, "message": "Submission received"}


@router.get("/submissions/{assignment_id}")
async def get_submissions(assignment_id: str, user=Depends(verify_token)):
    db = get_firestore()
    caller = db.collection("users").document(user["uid"]).get()
    if not caller.exists or caller.to_dict().get("role") not in ("instructor", "admin"):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    docs = db.collection("submissions").where("assignment_id", "==", assignment_id).stream()
    return [{"id": d.id, **d.to_dict()} for d in docs]


@router.post("/quiz")
async def create_quiz(body: QuizModel, user=Depends(verify_token)):
    db = get_firestore()
    caller = db.collection("users").document(user["uid"]).get()
    if not caller.exists or caller.to_dict().get("role") not in ("instructor", "admin"):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    qid = str(uuid.uuid4())
    db.collection("quizzes").document(qid).set({
        **body.dict(),
        "instructorId": user["uid"],
        "createdAt": firestore.SERVER_TIMESTAMP,
    })
    return {"id": qid, "message": "Quiz created"}


@router.get("/quiz/{course_id}")
async def get_quizzes(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    docs = db.collection("quizzes").where("course_id", "==", course_id).stream()
    return [{"id": d.id, **d.to_dict()} for d in docs]
