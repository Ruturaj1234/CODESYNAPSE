from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List
from firebase_admin import firestore
import uuid

from services.firebase_service import verify_token, get_firestore
from execution.runner import execute_code

router = APIRouter()


# ── Pydantic models ─────────────────────────────────────────────────────────

class LessonModel(BaseModel):
    title: str
    content: str
    order: int = 0
    code_example: Optional[str] = None
    language: Optional[str] = None


class LessonUpdateModel(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    order: Optional[int] = None
    code_example: Optional[str] = None
    language: Optional[str] = None


class CourseModel(BaseModel):
    title: str
    description: str
    language: str
    level: str = "beginner"
    tags: List[str] = []


class CourseUpdateModel(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    language: Optional[str] = None
    level: Optional[str] = None
    tags: Optional[List[str]] = None


class CodingQuestionModel(BaseModel):
    title: str
    description: str
    language: str
    starter_code: str = ""
    solution_code: str = ""
    expected_output: str = ""
    test_cases: List[dict] = []
    difficulty: str = "easy"
    order: int = 0


class QuizQuestionModel(BaseModel):
    question: str
    options: List[str]
    correct_index: int
    explanation: str = ""


class QuizModel(BaseModel):
    title: str
    questions: List[QuizQuestionModel]
    order: int = 0


class QuestionSubmitModel(BaseModel):
    code: str = Field(..., max_length=50_000)
    language: Optional[str] = None


class QuizSubmitModel(BaseModel):
    answers: List[int]


class SavedVisualizationModel(BaseModel):
    title: str
    language: str
    code: str
    stdin: str = ""
    output: str = ""
    steps: list = []
    error: Optional[str] = None


# ── helpers ─────────────────────────────────────────────────────────────────

def _serialize(d: dict) -> dict:
    for k, v in list(d.items()):
        if hasattr(v, "isoformat"):
            d[k] = v.isoformat()
    return d


def _is_instructor(uid: str, db) -> bool:
    doc = db.collection("users").document(uid).get()
    return doc.exists and doc.to_dict().get("role") in ("instructor", "admin")


def _role(uid: str, db) -> str:
    doc = db.collection("users").document(uid).get()
    return doc.to_dict().get("role", "student") if doc.exists else "student"


def _enrollment_ref(db, user_uid: str, course_id: str):
    return db.collection("enrollments").document(f"{user_uid}_{course_id}")


def _course_content(db, course_id: str):
    """Current ids/totals for each progress section."""
    course_ref = db.collection("courses").document(course_id)
    lesson_ids   = [d.id for d in course_ref.collection("lessons").stream()]
    question_ids = [d.id for d in course_ref.collection("questions").stream()]
    quiz_totals  = {}
    for d in course_ref.collection("quizzes").stream():
        quiz_totals[d.id] = len((d.to_dict() or {}).get("questions", []))
    return lesson_ids, question_ids, quiz_totals


def _progress_breakdown(data: dict, lesson_ids, question_ids, quiz_totals) -> dict:
    """
    Overall = mean of the three section percentages, ignoring empty sections
    (a course without quizzes must not lose a third of its progress).
    """
    completed_lessons   = sorted(set(data.get("completedLessons", [])) & set(lesson_ids))
    completed_questions = sorted(set(data.get("completedQuestions", [])) & set(question_ids))

    quiz_best = data.get("quizBest", {}) or {}
    quiz_done = 0
    for quiz_id, total in quiz_totals.items():
        if total > 0 and quiz_best.get(quiz_id, -1) >= total:
            quiz_done += 1

    lesson_pct   = round(100 * len(completed_lessons) / len(lesson_ids)) if lesson_ids else None
    question_pct = round(100 * len(completed_questions) / len(question_ids)) if question_ids else None
    quiz_pct     = round(100 * quiz_done / len(quiz_totals)) if quiz_totals else None

    pcts = [p for p in (lesson_pct, quiz_pct, question_pct) if p is not None]
    overall = round(sum(pcts) / len(pcts)) if pcts else 0

    return {
        "overall": overall,
        "lessonPct": lesson_pct,
        "quizPct": quiz_pct,
        "questionPct": question_pct,
        "lessonsTotal": len(lesson_ids),
        "lessonsCompleted": len(completed_lessons),
        "questionsTotal": len(question_ids),
        "questionsCompleted": len(completed_questions),
        "quizzesTotal": len(quiz_totals),
        "quizzesCompleted": quiz_done,
        "completedLessons": completed_lessons,
        "completedQuestions": completed_questions,
    }


def _persist_progress(db, user_uid: str, course_id: str, data: dict, breakdown: dict):
    """Store the breakdown on the enrollment doc so both dashboards read one source of truth."""
    _enrollment_ref(db, user_uid, course_id).update({
        "progress":        breakdown["overall"],
        "lessonPct":       breakdown["lessonPct"],
        "quizPct":         breakdown["quizPct"],
        "questionPct":     breakdown["questionPct"],
        "lessonsCompleted": breakdown["lessonsCompleted"],
        "lessonsTotal":    breakdown["lessonsTotal"],
        "quizzesCompleted": breakdown["quizzesCompleted"],
        "quizzesTotal":    breakdown["quizzesTotal"],
        "questionsCompleted": breakdown["questionsCompleted"],
        "questionsTotal":  breakdown["questionsTotal"],
        "completedLessons":   breakdown["completedLessons"],
        "completedQuestions": breakdown["completedQuestions"],
        "progressUpdatedAt": firestore.SERVER_TIMESTAMP,
    })


def _recompute_progress(db, user_uid: str, course_id: str) -> dict:
    """Recompute one student's progress from live content + stored activity."""
    ref = _enrollment_ref(db, user_uid, course_id)
    snap = ref.get()
    if not snap.exists:
        return {"enrolled": False, "overall": 0}
    data = snap.to_dict() or {}
    lesson_ids, question_ids, quiz_totals = _course_content(db, course_id)
    breakdown = _progress_breakdown(data, lesson_ids, question_ids, quiz_totals)
    _persist_progress(db, user_uid, course_id, data, breakdown)
    return {"enrolled": True, **breakdown}


def _recompute_all_for_course(db, course_id: str):
    """
    Called after any content change (lesson/question/quiz add or delete).
    Prunes stale activity ids so deleted items stop counting, preserves every
    valid completion, and refreshes each enrollment's stored breakdown.
    """
    lesson_ids, question_ids, quiz_totals = _course_content(db, course_id)
    enrollments = db.collection("enrollments").where("courseId", "==", course_id).stream()
    for e in enrollments:
        data = e.to_dict() or {}
        ref = db.collection("enrollments").document(e.id)
        # Preserve only activity that still exists in the course
        ref.update({
            "completedLessons":   sorted(set(data.get("completedLessons", [])) & set(lesson_ids)),
            "completedQuestions": sorted(set(data.get("completedQuestions", [])) & set(question_ids)),
            "quizBest":           {k: v for k, v in (data.get("quizBest", {}) or {}).items() if k in quiz_totals},
        })
        snap = ref.get()
        breakdown = _progress_breakdown(snap.to_dict() or {}, lesson_ids, question_ids, quiz_totals)
        _persist_progress(db, snap.to_dict()["userId"], course_id, snap.to_dict(), breakdown)


# ── Published courses (students + instructors) ───────────────────────────────

@router.get("/")
async def list_courses(user=Depends(verify_token)):
    db = get_firestore()
    docs = db.collection("courses").where("published", "==", True).stream()
    return [_serialize({"id": d.id, **d.to_dict()}) for d in docs]


@router.get("/my")
async def my_courses(user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    docs = db.collection("courses").where("instructorId", "==", user["uid"]).stream()
    return [_serialize({"id": d.id, **d.to_dict()}) for d in docs]


# ── Saved Visualizations (defined before dynamic /{course_id} routes) ────────

@router.get("/visualizations/saved")
async def get_saved_visualizations(user=Depends(verify_token)):
    db = get_firestore()
    docs = (db.collection("saved_visualizations")
              .where("userId", "==", user["uid"])
              .order_by("savedAt", direction=firestore.Query.DESCENDING)
              .stream())
    return [_serialize({"id": d.id, **d.to_dict()}) for d in docs]


@router.post("/visualizations/save")
async def save_visualization(body: SavedVisualizationModel, user=Depends(verify_token)):
    db = get_firestore()
    vid = str(uuid.uuid4())
    db.collection("saved_visualizations").document(vid).set({
        **body.dict(), "userId": user["uid"], "savedAt": firestore.SERVER_TIMESTAMP,
    })
    return {"id": vid, "message": "Visualization saved"}


@router.put("/visualizations/{viz_id}/rename")
async def rename_visualization(viz_id: str, title: str, user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("saved_visualizations").document(viz_id).get()
    if not doc.exists or doc.to_dict().get("userId") != user["uid"]:
        raise HTTPException(status_code=403, detail="Not found or not yours.")
    db.collection("saved_visualizations").document(viz_id).update({"title": title})
    return {"message": "Renamed"}


@router.delete("/visualizations/{viz_id}")
async def delete_visualization(viz_id: str, user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("saved_visualizations").document(viz_id).get()
    if not doc.exists or doc.to_dict().get("userId") != user["uid"]:
        raise HTTPException(status_code=403, detail="Not found or not yours.")
    db.collection("saved_visualizations").document(viz_id).delete()
    return {"message": "Deleted"}


# ── Course CRUD ──────────────────────────────────────────────────────────────

@router.get("/{course_id}")
async def get_course(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("courses").document(course_id).get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Course not found")
    data = doc.to_dict()
    # Students may only open published courses; owner/admin may open drafts.
    if not data.get("published"):
        if data.get("instructorId") != user["uid"] and _role(user["uid"], db) != "admin":
            raise HTTPException(status_code=403, detail="Course is not published.")
    return _serialize({"id": doc.id, **data})


@router.post("/")
async def create_course(body: CourseModel, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor or admin access required.")
    course_id = str(uuid.uuid4())
    caller_doc = db.collection("users").document(user["uid"]).get()
    instructor_name = caller_doc.to_dict().get("name", "") if caller_doc.exists else ""
    db.collection("courses").document(course_id).set({
        **body.dict(),
        "instructorId": user["uid"],
        "instructorName": instructor_name,
        "published": False,
        "enrollmentCount": 0,
        "createdAt": firestore.SERVER_TIMESTAMP,
        "updatedAt": firestore.SERVER_TIMESTAMP,
    })
    created = db.collection("courses").document(course_id).get()
    return _serialize({"id": course_id, **created.to_dict()})


@router.put("/{course_id}")
async def update_course(course_id: str, body: CourseUpdateModel, user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("courses").document(course_id).get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Course not found")
    if doc.to_dict().get("instructorId") != user["uid"] and _role(user["uid"], db) != "admin":
        raise HTTPException(status_code=403, detail="Not your course.")
    updates = {k: v for k, v in body.dict().items() if v is not None}
    updates["updatedAt"] = firestore.SERVER_TIMESTAMP
    db.collection("courses").document(course_id).update(updates)
    return {"message": "Course updated"}


@router.delete("/{course_id}")
async def delete_course(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("courses").document(course_id).get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Course not found")
    if doc.to_dict().get("instructorId") != user["uid"] and _role(user["uid"], db) != "admin":
        raise HTTPException(status_code=403, detail="Not your course.")
    db.collection("courses").document(course_id).delete()
    return {"message": "Course deleted"}


@router.put("/{course_id}/publish")
async def publish_course(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("courses").document(course_id).get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Course not found")
    if doc.to_dict().get("instructorId") != user["uid"] and _role(user["uid"], db) != "admin":
        raise HTTPException(status_code=403, detail="Not your course.")
    db.collection("courses").document(course_id).update({
        "published": True, "updatedAt": firestore.SERVER_TIMESTAMP
    })
    return {"message": "Course published"}


@router.put("/{course_id}/unpublish")
async def unpublish_course(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    doc = db.collection("courses").document(course_id).get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Course not found")
    if doc.to_dict().get("instructorId") != user["uid"] and _role(user["uid"], db) != "admin":
        raise HTTPException(status_code=403, detail="Not your course.")
    db.collection("courses").document(course_id).update({
        "published": False, "updatedAt": firestore.SERVER_TIMESTAMP
    })
    return {"message": "Course unpublished"}


# ── Lessons ──────────────────────────────────────────────────────────────────

@router.get("/{course_id}/lessons")
async def get_lessons(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    docs = (db.collection("courses").document(course_id)
              .collection("lessons").order_by("order").stream())
    return [_serialize({"id": d.id, **d.to_dict()}) for d in docs]


@router.post("/{course_id}/lessons")
async def add_lesson(course_id: str, body: LessonModel, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    lesson_id = str(uuid.uuid4())
    db.collection("courses").document(course_id).collection("lessons").document(lesson_id).set({
        **body.dict(), "id": lesson_id, "createdAt": firestore.SERVER_TIMESTAMP,
    })
    db.collection("courses").document(course_id).update({"updatedAt": firestore.SERVER_TIMESTAMP})
    _recompute_all_for_course(db, course_id)
    created = db.collection("courses").document(course_id).collection("lessons").document(lesson_id).get()
    return _serialize({"id": lesson_id, **created.to_dict()})


@router.put("/{course_id}/lessons/{lesson_id}")
async def update_lesson(course_id: str, lesson_id: str, body: LessonUpdateModel, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    updates = {k: v for k, v in body.dict().items() if v is not None}
    if updates:
        db.collection("courses").document(course_id).collection("lessons").document(lesson_id).update(updates)
    return {"message": "Lesson updated"}


@router.delete("/{course_id}/lessons/{lesson_id}")
async def delete_lesson(course_id: str, lesson_id: str, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    db.collection("courses").document(course_id).collection("lessons").document(lesson_id).delete()
    _recompute_all_for_course(db, course_id)
    return {"message": "Lesson deleted"}


# ── Coding Questions ─────────────────────────────────────────────────────────

@router.get("/{course_id}/questions")
async def get_questions(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    docs = (db.collection("courses").document(course_id)
              .collection("questions").order_by("order").stream())
    return [_serialize({"id": d.id, **d.to_dict()}) for d in docs]


@router.post("/{course_id}/questions")
async def add_question(course_id: str, body: CodingQuestionModel, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    qid = str(uuid.uuid4())
    db.collection("courses").document(course_id).collection("questions").document(qid).set({
        **body.dict(), "id": qid, "createdAt": firestore.SERVER_TIMESTAMP,
    })
    _recompute_all_for_course(db, course_id)
    return {"id": qid, "message": "Question added"}


@router.delete("/{course_id}/questions/{question_id}")
async def delete_question(course_id: str, question_id: str, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    db.collection("courses").document(course_id).collection("questions").document(question_id).delete()
    _recompute_all_for_course(db, course_id)
    return {"message": "Question deleted"}


@router.post("/{course_id}/questions/{question_id}/submit")
async def submit_question(course_id: str, question_id: str, body: QuestionSubmitModel,
                          user=Depends(verify_token)):
    """
    Student submits code for a coding question. The backend executes the code
    in Docker for every test input and compares against the expected output.
    A question counts as completed only when ALL test cases pass.
    """
    db = get_firestore()
    if _role(user["uid"], db) != "student":
        raise HTTPException(status_code=403, detail="Only students can submit answers.")
    ref = _enrollment_ref(db, user["uid"], course_id)
    snap = ref.get()
    if not snap.exists:
        raise HTTPException(status_code=403, detail="Enroll in this course first.")
    data = snap.to_dict() or {}

    qdoc = db.collection("courses").document(course_id).collection("questions").document(question_id).get()
    if not qdoc.exists:
        raise HTTPException(status_code=404, detail="Question not found.")
    q = qdoc.to_dict()

    language  = body.language or q.get("language", "python")
    expected  = (q.get("expected_output") or "").strip()
    tests      = q.get("test_cases") or []
    inputs     = [str(t.get("input", "")) for t in tests][:5] or [""]

    already_done = question_id in (data.get("completedQuestions", []) or [])
    passed_all = already_done  # an already-passed question stays passed without re-running
    first_output, first_error = "", None

    if not already_done:
        for idx, test_input in enumerate(inputs):
            result = await execute_code(language, body.code, test_input)
            if idx == 0:
                first_output = result.get("output", "")
                first_error  = result.get("error")
            if result.get("error_type") == "timeout":
                return {"passed": False, "output": first_output,
                        "error": result.get("error"), "errorType": "timeout",
                        "progress": _recompute_progress(db, user["uid"], course_id)}
            if result.get("error"):
                return {"passed": False, "output": first_output,
                        "error": result.get("error"), "errorType": result.get("error_type"),
                        "progress": _recompute_progress(db, user["uid"], course_id)}
            got = (result.get("output") or "").strip()
            if expected and got != expected:
                return {"passed": False, "output": first_output,
                        "error": f"Output did not match the expected result (test case {idx + 1}).",
                        "errorType": "mismatch",
                        "progress": _recompute_progress(db, user["uid"], course_id)}
        passed_all = True

    completed = set(data.get("completedQuestions", []) or [])
    if passed_all:
        completed.add(question_id)
        ref.update({"completedQuestions": sorted(completed)})

    # Submission history (append-only, never inflates progress)
    db.collection("question_submissions").add({
        "userId": user["uid"], "courseId": course_id, "questionId": question_id,
        "passed": passed_all, "language": language,
        "submittedAt": firestore.SERVER_TIMESTAMP,
    })

    breakdown = _recompute_progress(db, user["uid"], course_id)
    return {"passed": passed_all, "output": first_output, "error": None,
            "errorType": None, "progress": breakdown}


# ── Quizzes ──────────────────────────────────────────────────────────────────

@router.get("/{course_id}/quizzes")
async def get_quizzes(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    docs = (db.collection("courses").document(course_id)
              .collection("quizzes").order_by("order").stream())
    return [_serialize({"id": d.id, **d.to_dict()}) for d in docs]


@router.post("/{course_id}/quizzes")
async def add_quiz(course_id: str, body: QuizModel, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    qid = str(uuid.uuid4())
    db.collection("courses").document(course_id).collection("quizzes").document(qid).set({
        **body.dict(), "id": qid, "createdAt": firestore.SERVER_TIMESTAMP,
    })
    _recompute_all_for_course(db, course_id)
    return {"id": qid, "message": "Quiz added"}


@router.delete("/{course_id}/quizzes/{quiz_id}")
async def delete_quiz(course_id: str, quiz_id: str, user=Depends(verify_token)):
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    db.collection("courses").document(course_id).collection("quizzes").document(quiz_id).delete()
    _recompute_all_for_course(db, course_id)
    return {"message": "Quiz deleted"}


@router.get("/{course_id}/quizzes/{quiz_id}/attempts")
async def get_quiz_attempts(course_id: str, quiz_id: str, user=Depends(verify_token)):
    """Caller's attempt history + best score for one quiz."""
    db = get_firestore()
    attempts = (db.collection("quiz_attempts")
                  .where("userId", "==", user["uid"])
                  .where("quizId", "==", quiz_id)
                  .order_by("attemptedAt", direction=firestore.Query.DESCENDING)
                  .limit(20).stream())
    history = []
    last_answers = None
    for d in attempts:
        raw = d.to_dict() or {}
        if last_answers is None:
            last_answers = raw.get("answers")
        history.append(_serialize({
            "id": d.id, "score": raw.get("score"), "total": raw.get("total"),
            "attemptedAt": raw.get("attemptedAt"),
        }))
    ref = _enrollment_ref(db, user["uid"], course_id)
    snap = ref.get()
    data = snap.to_dict() or {} if snap.exists else {}
    best = (data.get("quizBest", {}) or {}).get(quiz_id)
    attempts_count = (data.get("quizAttempts", {}) or {}).get(quiz_id, len(history))
    return {"attempts": history, "best": best, "attemptCount": attempts_count,
            "lastAnswers": last_answers}


@router.post("/{course_id}/quizzes/{quiz_id}/submit")
async def submit_quiz(course_id: str, quiz_id: str, body: QuizSubmitModel,
                      user=Depends(verify_token)):
    """
    Record a quiz attempt. Best score per quiz is kept; a quiz only counts as
    completed for progress when every answer was correct. Reattempts are
    always allowed and never double-count progress (sets are idempotent).
    """
    db = get_firestore()
    if _role(user["uid"], db) != "student":
        raise HTTPException(status_code=403, detail="Only students can submit quizzes.")
    ref = _enrollment_ref(db, user["uid"], course_id)
    snap = ref.get()
    if not snap.exists:
        raise HTTPException(status_code=403, detail="Enroll in this course first.")
    data = snap.to_dict() or {}

    qdoc = db.collection("courses").document(course_id).collection("quizzes").document(quiz_id).get()
    if not qdoc.exists:
        raise HTTPException(status_code=404, detail="Quiz not found.")
    questions = qdoc.to_dict().get("questions", [])

    answers = body.answers[:len(questions)]
    score = sum(
        1 for i, q in enumerate(questions)
        if i < len(answers) and answers[i] == q.get("correct_index")
    )
    total = len(questions)

    quiz_best = dict(data.get("quizBest", {}) or {})
    quiz_attempts = dict(data.get("quizAttempts", {}) or {})
    prev_best = quiz_best.get(quiz_id, -1)
    quiz_best[quiz_id] = max(prev_best, score)
    quiz_attempts[quiz_id] = quiz_attempts.get(quiz_id, 0) + 1
    ref.update({"quizBest": quiz_best, "quizAttempts": quiz_attempts})

    # Attempt history record
    db.collection("quiz_attempts").add({
        "userId": user["uid"], "courseId": course_id, "quizId": quiz_id,
        "answers": answers, "score": score, "total": total,
        "attemptedAt": firestore.SERVER_TIMESTAMP,
    })

    breakdown = _recompute_progress(db, user["uid"], course_id)
    return {
        "score": score, "total": total,
        "best": quiz_best[quiz_id],
        "perfect": total > 0 and quiz_best[quiz_id] >= total,
        "progress": breakdown,
    }


# ── Enrollment / progress ────────────────────────────────────────────────────

@router.post("/{course_id}/enroll")
async def enroll(course_id: str, user=Depends(verify_token)):
    """Students only — instructors/admins manage courses instead of enrolling."""
    db = get_firestore()
    if _role(user["uid"], db) != "student":
        raise HTTPException(status_code=403, detail="Only student accounts can enroll in courses.")
    course_doc = db.collection("courses").document(course_id).get()
    if not course_doc.exists or not course_doc.to_dict().get("published"):
        raise HTTPException(status_code=404, detail="Published course not found.")
    doc_id = f"{user['uid']}_{course_id}"
    existing = db.collection("enrollments").document(doc_id).get()
    if existing.exists:
        return {"message": "Already enrolled"}
    db.collection("enrollments").document(doc_id).set({
        "userId": user["uid"], "courseId": course_id,
        "enrolledAt": firestore.SERVER_TIMESTAMP,
        "progress": 0, "completedLessons": [], "completedQuestions": [],
        "quizBest": {}, "quizAttempts": {},
    })
    db.collection("courses").document(course_id).update({
        "enrollmentCount": firestore.Increment(1)
    })
    return {"message": "Enrolled successfully"}


@router.get("/{course_id}/enrollment-status")
async def enrollment_status(course_id: str, user=Depends(verify_token)):
    """Enrollment flag plus a live (read-only) progress breakdown."""
    db = get_firestore()
    snap = _enrollment_ref(db, user["uid"], course_id).get()
    if not snap.exists:
        return {"enrolled": False, "data": None}
    data = snap.to_dict() or {}
    lesson_ids, question_ids, quiz_totals = _course_content(db, course_id)
    breakdown = _progress_breakdown(data, lesson_ids, question_ids, quiz_totals)
    return {"enrolled": True, "data": _serialize(data), "progress": breakdown}


@router.post("/{course_id}/complete-lesson/{lesson_id}")
async def complete_lesson(course_id: str, lesson_id: str, user=Depends(verify_token)):
    db = get_firestore()
    if _role(user["uid"], db) != "student":
        raise HTTPException(status_code=403, detail="Only students can complete lessons.")
    ref = _enrollment_ref(db, user["uid"], course_id)
    snap = ref.get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="Not enrolled")
    data = snap.to_dict() or {}
    completed = set(data.get("completedLessons", []) or [])
    completed.add(lesson_id)
    ref.update({"completedLessons": sorted(completed)})
    breakdown = _recompute_progress(db, user["uid"], course_id)
    return breakdown


@router.get("/{course_id}/progress")
async def my_course_progress(course_id: str, user=Depends(verify_token)):
    db = get_firestore()
    return _recompute_progress(db, user["uid"], course_id)


@router.get("/{course_id}/students")
async def get_enrolled_students(course_id: str, user=Depends(verify_token)):
    """Instructor view: per-student cumulative + per-section progress."""
    db = get_firestore()
    if not _is_instructor(user["uid"], db):
        raise HTTPException(status_code=403, detail="Instructor access required.")
    # Refresh breakdowns so instructors always see current numbers.
    _recompute_all_for_course(db, course_id)

    lesson_ids, question_ids, quiz_totals = _course_content(db, course_id)
    docs = db.collection("enrollments").where("courseId", "==", course_id).stream()
    result = []
    for d in docs:
        data = _serialize(d.to_dict())
        breakdown = _progress_breakdown(d.to_dict() or {}, lesson_ids, question_ids, quiz_totals)
        student = db.collection("users").document(data["userId"]).get()
        if student.exists:
            sd = student.to_dict()
            data["studentName"]  = sd.get("name", "")
            data["studentEmail"] = sd.get("email", "")
        data["progress"] = breakdown
        result.append(data)
    return result
