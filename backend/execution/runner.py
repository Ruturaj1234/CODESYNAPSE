"""
Secure code execution via Docker.

Root-cause fixes for the previous "Compilation Time Limit" failures:
  1. Compile containers now get their own generous memory/CPU budget
     (javac and g++ regularly exceed 128MB / half a core and were being
     OOM-killed or crawling past the old 30s cap).
  2. The old timeout also absorbed the one-time Docker image download
     (gcc:13 / openjdk:17-slim are hundreds of MB). We now verify/pull
     images with a long dedicated timeout before running anything.
  3. Errors are typed (compile | runtime | timeout | docker) so the UI can
     distinguish genuine timeouts from compilation failures.

Execution flow: FastAPI -> docker run (isolated) -> compile (C/C++/Java)
-> run -> structured result. Never executes in the API process.
"""

import asyncio
import os
import tempfile
import json
from typing import Optional

from config import settings
from execution.tracer import build_python_tracer_script, normalize_trace

DOCKER_IMAGES = {
    "python": "python:3.11-slim",
    "c":      "gcc:13",
    "cpp":    "gcc:13",
    "java":   "eclipse-temurin:17-jdk-jammy",
}

LANGUAGE_CONFIG = {
    "python": {"filename": "solution.py",    "compile": None,                          "run": "python /code/solution.py"},
    "c":      {"filename": "solution.c",      "compile": "gcc /code/solution.c -o /code/solution -lm", "run": "/code/solution"},
    "cpp":    {"filename": "solution.cpp",    "compile": "g++ /code/solution.cpp -o /code/solution",   "run": "/code/solution"},
    "java":   {"filename": "Solution.java",   "compile": "javac /code/Solution.java",                  "run": "java -cp /code Solution"},
}

# JVM runtimes need more memory than compiled binaries / CPython
RUNTIME_MEM = {"python": "256m", "c": "256m", "cpp": "256m", "java": "512m"}


def _result(output="", error=None, error_type=None, steps=None, truncated=False, note=None):
    return {
        "output": output,
        "error": error,
        "error_type": error_type,
        "steps": steps or [],
        "truncated": truncated,
        "note": note,
    }


async def _ensure_image(image: str) -> Optional[str]:
    """Make sure the image exists locally; pull with a long timeout if missing."""
    try:
        inspect = await asyncio.create_subprocess_exec(
            "docker", "image", "inspect", image,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL,
        )
        await asyncio.wait_for(inspect.communicate(), timeout=20)
        if inspect.returncode == 0:
            return None  # already present
    except FileNotFoundError:
        return "Docker is not installed or not running."
    except asyncio.TimeoutError:
        return "Docker did not respond while checking images."

    # Image missing — pull it with a generous timeout (first-ever use only)
    try:
        pull = await asyncio.create_subprocess_exec(
            "docker", "pull", image,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
        await asyncio.wait_for(pull.communicate(), timeout=900)
        if pull.returncode == 0:
            return None
        return (f"Execution image '{image}' is not available locally and the pull failed. "
                f"Run 'docker pull {image}' once manually.")
    except asyncio.TimeoutError:
        return (f"Pulling execution image '{image}' took too long. "
                f"Run 'docker pull {image}' once manually, then retry.")
    except FileNotFoundError:
        return "Docker is not installed or not running."


async def _run_container(image, command, workdir, *, mem, cpu, timeout,
                         writable=False, stdin=None, stage="run"):
    """Run one docker container. Returns (stdout, stderr, rc, timeout_flag)."""
    args = [
        "docker", "run", "--rm",
        "--network=none",
        f"--memory={mem}",
        f"--cpu-quota={cpu}",
        "--pids-limit=128",
    ]
    if writable:
        # Compile stage writes the binary/class files next to the sources
        args += ["-v", f"{workdir}:/code"]
    else:
        args += [
            "--read-only",
            "--tmpfs=/tmp:rw,size=32m",
            "-v", f"{workdir}:/code:ro",
        ]
    args += ["-i", image, "sh", "-c", command]

    proc = None
    try:
        proc = await asyncio.create_subprocess_exec(
            *args,
            stdin=asyncio.subprocess.PIPE if stdin is not None else asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        raw_stdin = stdin.encode() if stdin is not None else None
        stdout, stderr = await asyncio.wait_for(proc.communicate(input=raw_stdin), timeout=timeout)
        return stdout.decode(errors="replace"), stderr.decode(errors="replace"), proc.returncode or 0, False
    except asyncio.TimeoutError:
        if proc:
            try:
                proc.kill()
            except Exception:
                pass
        return "", f"{stage} exceeded the {timeout}s time limit and was stopped.", -1, True
    except FileNotFoundError:
        return "", "Docker is not installed or not running.", -2, False


async def execute_code(language: str, code: str, stdin: str = "") -> dict:
    language = (language or "").lower()
    if language not in LANGUAGE_CONFIG:
        return _result(error=f"Unsupported language: {language}", error_type="compile")

    image = DOCKER_IMAGES[language]
    cfg = LANGUAGE_CONFIG[language]

    # Image availability is checked/pulled with its own long timeout so that
    # first-use downloads never eat into the compile/run budgets.
    pull_err = await _ensure_image(image)
    if pull_err:
        return _result(error=pull_err, error_type="docker")

    run_mem = RUNTIME_MEM.get(language, settings.docker_mem_limit)

    with tempfile.TemporaryDirectory(prefix="codesynapse_") as tmpdir:
        code_path = os.path.join(tmpdir, cfg["filename"])

        if language == "python":
            tracer_script = build_python_tracer_script(code, stdin)
            with open(code_path, "w") as f:
                f.write(tracer_script)
            stdout, stderr, rc, timed_out = await _run_container(
                image, f"python /code/{cfg['filename']}", tmpdir,
                mem=run_mem, cpu=settings.docker_cpu_quota,
                timeout=settings.docker_timeout, stdin=stdin,
            )
            if timed_out:
                return _result(error="Your program ran past the execution time limit "
                                    "(possible infinite loop) and was stopped.",
                               error_type="timeout")
            if rc == 2 and "Docker" in stderr:
                return _result(error=stderr, error_type="docker")
            # The tracer prints a single JSON document to stdout.
            text = stdout.strip()
            start = text.find("{")
            if start != -1:
                try:
                    payload = json.loads(text[start:])
                    steps = normalize_trace(payload.get("steps", []), "python")
                    err = payload.get("error")
                    return _result(
                        output=payload.get("output", ""),
                        error=err,
                        error_type="runtime" if err else None,
                        steps=steps,
                        truncated=payload.get("truncated", False),
                    )
                except json.JSONDecodeError:
                    pass
            return _result(output=stdout, error=stderr or None,
                           error_type="runtime" if stderr else None)

        # ── C / C++ / Java ────────────────────────────────────────────────
        with open(code_path, "w") as f:
            f.write(code)

        if cfg["compile"]:
            stdout_c, stderr_c, rc_c, timed_out_c = await _run_container(
                image, cfg["compile"], tmpdir,
                mem=settings.docker_compile_mem,
                cpu=settings.docker_compile_cpu,
                timeout=settings.docker_compile_timeout,
                writable=True, stage="Compilation",
            )
            if timed_out_c:
                return _result(error="Compilation exceeded the time limit and was stopped.",
                               error_type="timeout")
            if rc_c == 2 and "Docker" in stderr_c:
                return _result(error=stderr_c, error_type="docker")
            if rc_c != 0:
                return _result(error=stderr_c.strip() or "Compilation failed.",
                               error_type="compile")

        stdout, stderr, rc, timed_out = await _run_container(
            image, cfg["run"], tmpdir,
            mem=run_mem, cpu=settings.docker_cpu_quota,
            timeout=settings.docker_timeout, stdin=stdin,
        )
        if timed_out:
            return _result(error="Your program ran past the execution time limit "
                                "(possible infinite loop) and was stopped.",
                           error_type="timeout")
        if rc == 2 and "Docker" in stderr:
            return _result(error=stderr, error_type="docker")

        err = None
        err_type = None
        if rc != 0:
            err = stderr.strip() or f"Program exited with code {rc}."
            err_type = "runtime"
        return _result(
            output=stdout,
            error=err,
            error_type=err_type,
            note=("Step-by-step visualization is fully supported for Python; "
                  "C/C++/Java show program output only.") if rc == 0 else None,
        )
