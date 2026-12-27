from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List

from services.firebase_service import verify_token
from services.gemini_service import (
    explain_code,
    explain_error,
    explain_execution_step,
    explain_concept,
    chat_with_tutor,
)

router = APIRouter()


class ExplainCodeRequest(BaseModel):
    code: str = Field(..., max_length=20_000)
    language: str
    tutor_language: str = "english"
    context: Optional[str] = None


class ExplainErrorRequest(BaseModel):
    code: str = Field(..., max_length=20_000)
    error: str = Field(..., max_length=5_000)
    language: str
    tutor_language: str = "english"


class ExplainStepRequest(BaseModel):
    code: str = Field(..., max_length=20_000)
    step: dict
    language: str
    tutor_language: str = "english"


class ConceptRequest(BaseModel):
    concept: str = Field(..., max_length=500)
    tutor_language: str = "english"
    example_code: Optional[str] = None


class ChatMessage(BaseModel):
    role: str  # "user" | "model"
    content: str = Field(..., max_length=5_000)


class ChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(..., max_length=20)
    tutor_language: str = "english"
    code_context: Optional[str] = None


class AIResponse(BaseModel):
    explanation: str


@router.post("/explain-code", response_model=AIResponse)
async def api_explain_code(body: ExplainCodeRequest, user=Depends(verify_token)):
    text = await explain_code(body.code, body.language, body.tutor_language, body.context)
    return {"explanation": text}


@router.post("/explain-error", response_model=AIResponse)
async def api_explain_error(body: ExplainErrorRequest, user=Depends(verify_token)):
    text = await explain_error(body.code, body.error, body.language, body.tutor_language)
    return {"explanation": text}


@router.post("/explain-step", response_model=AIResponse)
async def api_explain_step(body: ExplainStepRequest, user=Depends(verify_token)):
    text = await explain_execution_step(body.code, body.step, body.language, body.tutor_language)
    return {"explanation": text}


@router.post("/concept", response_model=AIResponse)
async def api_concept(body: ConceptRequest, user=Depends(verify_token)):
    text = await explain_concept(body.concept, body.tutor_language, body.example_code)
    return {"explanation": text}


@router.post("/chat", response_model=AIResponse)
async def api_chat(body: ChatRequest, user=Depends(verify_token)):
    messages = [{"role": m.role, "content": m.content} for m in body.messages]
    text = await chat_with_tutor(messages, body.tutor_language, body.code_context)
    return {"explanation": text}
