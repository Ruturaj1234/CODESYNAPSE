"""
Gemini AI Tutor Service - CodeSynapse
"""

import google.generativeai as genai
from config import settings
from typing import Optional
from pathlib import Path
from fastapi import HTTPException
from google.api_core import exceptions

# Gemini Configuration
genai.configure(api_key=settings.gemini_api_key)

MODEL_NAME = "gemini-2.5-flash"

_model = genai.GenerativeModel(
    model_name=MODEL_NAME
)

# Debug information
print("===================================")
print("Gemini AI Tutor Initialized")
print("Model:", _model.model_name)
print("File:", Path(__file__).resolve())
print("===================================")


LANGUAGE_PROMPTS = {
    "english": (
        "You are CodeSynapse AI Tutor. "
        "Explain clearly in English."
    ),
    "hindi": (
        "आप CodeSynapse AI ट्यूटर हैं। "
        "हिंदी में स्पष्ट रूप से समझाएं।"
    ),
    "marathi": (
        "आपण CodeSynapse AI शिक्षक आहात. "
        "मराठीत स्पष्टपणे समजावून सांगा."
    ),
}


def _build_system_prompt(language: str) -> str:
    base = LANGUAGE_PROMPTS.get(
        language.lower(),
        LANGUAGE_PROMPTS["english"]
    )

    return (
        f"{base}\n"
        "You are an expert programming teacher. "
        "Help students understand programming concepts, "
        "debug their code and explain execution steps. "
        "Use simple language and practical examples. "
        "Format code examples properly. "
        "Keep answers clear, concise and educational."
    )


# Common Gemini request handler
async def _generate_response(prompt: str, history=None) -> str:
    try:
        print("Gemini Request Model:", _model.model_name)

        if history is not None:
            chat = _model.start_chat(history=history)
            response = await chat.send_message_async(prompt)
        else:
            response = await _model.generate_content_async(
                prompt
            )

        return response.text

    except exceptions.NotFound as error:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini model {MODEL_NAME} is unavailable."
        ) from error

    except exceptions.ResourceExhausted as error:
        raise HTTPException(
            status_code=429,
            detail="Gemini API quota exceeded. Try again later."
        ) from error

    except exceptions.PermissionDenied as error:
        raise HTTPException(
            status_code=502,
            detail="Gemini API access denied. Check API configuration."
        ) from error

    except exceptions.InvalidArgument as error:
        raise HTTPException(
            status_code=400,
            detail="Invalid Gemini request or API configuration."
        ) from error

    except Exception as error:
        print("Gemini Error:", type(error).__name__)

        raise HTTPException(
            status_code=502,
            detail="AI Tutor could not generate a response."
        ) from error


# Explain Code
async def explain_code(
    code: str,
    language: str,
    tutor_language: str = "english",
    context: Optional[str] = None,
) -> str:

    system = _build_system_prompt(tutor_language)

    prompt = (
        f"{system}\n\n"
        f"Explain this {language} code step by step:\n"
        f"```{language}\n{code}\n```"
    )

    if context:
        prompt += f"\n\nAdditional context: {context}"

    return await _generate_response(prompt)


# Explain Error
async def explain_error(
    code: str,
    error: str,
    language: str,
    tutor_language: str = "english",
) -> str:

    system = _build_system_prompt(tutor_language)

    prompt = (
        f"{system}\n\n"
        f"This {language} program produced an error.\n"
        "Explain the error and provide corrected code.\n\n"
        f"Code:\n```{language}\n{code}\n```\n\n"
        f"Error:\n{error}"
    )

    return await _generate_response(prompt)


# Explain Execution Step
async def explain_execution_step(
    code: str,
    step: dict,
    language: str,
    tutor_language: str = "english",
) -> str:

    system = _build_system_prompt(tutor_language)

    line = step.get("line", "?")
    event = step.get("event", "line")
    locals_snapshot = step.get("locals", {})

    prompt = (
        f"{system}\n\n"
        f"Programming language: {language}\n"
        f"Current line: {line}\n"
        f"Event: {event}\n"
        f"Current variables: {locals_snapshot}\n\n"
        f"Full code:\n```{language}\n{code}\n```\n\n"
        "Explain what is happening at this step "
        "in simple terms."
    )

    return await _generate_response(prompt)


# Explain Concept
async def explain_concept(
    concept: str,
    tutor_language: str = "english",
    example_code: Optional[str] = None,
) -> str:

    system = _build_system_prompt(tutor_language)

    prompt = (
        f"{system}\n\n"
        f"Explain the programming concept: {concept}\n"
        "Include a simple practical example."
    )

    if example_code:
        prompt += (
            f"\n\nRelated code:\n"
            f"```\n{example_code}\n```"
        )

    return await _generate_response(prompt)


# AI Tutor Chat
async def chat_with_tutor(
    messages: list,
    tutor_language: str = "english",
    code_context: Optional[str] = None,
) -> str:

    if not messages:
        raise HTTPException(
            status_code=400,
            detail="Please enter a message."
        )

    system = _build_system_prompt(tutor_language)

    if code_context:
        system += (
            f"\n\nCurrent code context:\n"
            f"```\n{code_context}\n```"
        )

    history = []

    for msg in messages[:-1]:
        role = msg["role"]

        if role == "assistant":
            role = "model"

        if role in ("user", "model"):
            history.append({
                "role": role,
                "parts": [msg["content"]],
            })

    last_message = messages[-1]["content"]

    full_prompt = (
        f"{system}\n\n"
        f"Student question: {last_message}"
    )

    return await _generate_response(
        full_prompt,
        history=history
    )

    