from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from services.firebase_service import verify_token
from execution.runner import execute_code

router = APIRouter()


class ExecuteRequest(BaseModel):
    language: str = Field(..., description="python | c | cpp | java")
    code: str = Field(..., max_length=50_000)
    stdin: str = Field(default="", max_length=10_000)


class ExecuteResponse(BaseModel):
    output: str
    error: Optional[str]
    steps: list
    truncated: bool
    note: Optional[str] = None


@router.post("/run", response_model=ExecuteResponse)
async def run_code(
    body: ExecuteRequest,
    user=Depends(verify_token),
):
    """Execute user code securely and return output + execution trace."""
    if len(body.code.strip()) == 0:
        raise HTTPException(status_code=400, detail="Code cannot be empty.")

    result = await execute_code(body.language, body.code, body.stdin)
    return result


@router.post("/run-public", response_model=ExecuteResponse)
async def run_code_public(body: ExecuteRequest):
    """
    Public execution endpoint (no auth) for demo/playground.
    Rate-limited in production via reverse proxy.
    """
    if len(body.code.strip()) == 0:
        raise HTTPException(status_code=400, detail="Code cannot be empty.")

    result = await execute_code(body.language, body.code, body.stdin)
    return result
