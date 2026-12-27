"""
Execution tracer — records a structured, replayable trace of a Python program.

Step schema (additive; older saved sessions simply omit the newer fields and
the frontend falls back gracefully):
{
  line, event, func, locals, output (cumulative), delta (new stdout text),
  stack: [{ func, cur (live line), line (call site), args }],
  args (call event), arg (return value), condition, prompt/value (input event)
}
Events: line | call | return | output | input | exception
"""

import json
from typing import List, Dict, Any

PYTHON_TRACER_TEMPLATE = r"""
import sys, json, builtins, base64

_trace_steps   = []
_output_buffer = []
_stdin_lines   = None   # iterator over provided input lines
_call_stack    = [{"func": "<module>", "cur": 0, "line": 0, "args": None}]
_MAX_STEPS      = 800

def _safe(val):
    if isinstance(val, (int, float, str, bool, type(None))): return val
    if isinstance(val, (list, tuple)): return [_safe(v) for v in val[:20]]
    if isinstance(val, dict): return {str(k): _safe(v) for k, v in list(val.items())[:20]}
    return str(val)

def _locals(frame):
    return {k: _safe(v) for k, v in frame.f_locals.items() if not k.startswith('__')}

def _args(frame):
    code = frame.f_code
    names = code.co_varnames[:code.co_argcount]
    return {n: _safe(frame.f_locals.get(n)) for n in names}

def _snapshot(frame):
    return [dict(f) for f in _call_stack]

def _emit(step):
    if len(_trace_steps) < _MAX_STEPS:
        _trace_steps.append(step)

# ── print capture → immediate 'output' step with only the new text ──────────
_orig_print = builtins.print
def _capture_print(*a, **kw):
    text = kw.get('sep', ' ').join(str(x) for x in a) + kw.get('end', '\n')
    _output_buffer.append(text)
    _emit({"line": None, "event": "output", "func": _call_stack[-1]["func"],
           "locals": {}, "output": "".join(_output_buffer), "delta": text,
           "stack": _snapshot(None)})
builtins.print = _capture_print

# ── input capture → 'input' step with prompt + consumed value ───────────────
_orig_input = builtins.input
def _capture_input(prompt=""):
    line = next(_stdin_lines, None)
    if line is None:
        raise RuntimeError(
            "INPUT_EXHAUSTED: your program asked for more input than was provided. "
            "Add more input lines and run again.")
    _output_buffer.append(str(prompt))
    _emit({"line": None, "event": "input", "func": _call_stack[-1]["func"],
           "locals": {}, "output": "".join(_output_buffer), "delta": str(prompt),
           "stack": _snapshot(None), "prompt": str(prompt), "value": line.rstrip("\n")})
    return line
builtins.input = _capture_input

def _trace(frame, event, arg):
    filename = frame.f_code.co_filename
    if filename != '<user>':
        return _trace

    lineno    = frame.f_lineno
    func_name = frame.f_code.co_name
    top       = _call_stack[-1]

    if event == "line":
        top["cur"] = lineno                     # live frame line
        _emit({"line": lineno, "event": "line", "func": func_name,
               "locals": _locals(frame), "output": "".join(_output_buffer),
               "stack": _snapshot(frame)})
    elif event == "call":
        _call_stack.append({"func": func_name, "cur": lineno,
                            "line": lineno, "args": _args(frame)})
        _emit({"line": lineno, "event": "call", "func": func_name,
               "locals": _locals(frame), "output": "".join(_output_buffer),
               "stack": _snapshot(frame), "args": _args(frame)})
    elif event == "return":
        _emit({"line": lineno, "event": "return", "func": func_name,
               "locals": _locals(frame), "output": "".join(_output_buffer),
               "stack": _snapshot(frame), "arg": _safe(arg)})
        if len(_call_stack) > 1 and _call_stack[-1]["func"] == func_name:
            _call_stack.pop()
        _call_stack[-1]["cur"] = lineno
    elif event == "exception":
        _emit({"line": lineno, "event": "exception", "func": func_name,
               "locals": _locals(frame), "output": "".join(_output_buffer),
               "stack": _snapshot(frame), "arg": str(arg[1]) if arg else None})
    return _trace

_user_code   = base64.b64decode("__CODE_B64__").decode("utf-8")
_stdin_data  = base64.b64decode("__STDIN_B64__").decode("utf-8")
_stdin_lines = iter(_stdin_data.splitlines(keepends=True))

import io as _io
sys.stdin = _io.StringIO(_stdin_data)
sys.settrace(_trace)
_exec_error = None
try:
    exec(compile(_user_code, '<user>', 'exec'), {})
except RuntimeError as e:
    _exec_error = str(e) if "INPUT_EXHAUSTED" in str(e) else f"{e.__class__.__name__}: {e}"
except Exception as e:
    _exec_error = f"{e.__class__.__name__}: {e}"
finally:
    sys.settrace(None)

builtins.print  = _orig_print
builtins.input  = _orig_input
_orig_print(json.dumps({
    "steps": _trace_steps,
    "output": "".join(_output_buffer),
    "error": _exec_error,
    "truncated": len(_trace_steps) >= _MAX_STEPS,
}))
"""


def build_python_tracer_script(user_code: str, stdin: str) -> str:
    import base64
    script = PYTHON_TRACER_TEMPLATE.replace(
        "__CODE_B64__", base64.b64encode(user_code.encode()).decode())
    return script.replace(
        "__STDIN_B64__", base64.b64encode(stdin.encode()).decode())


def normalize_trace(steps: List[Dict], language: str) -> List[Dict[str, Any]]:
    """Map raw tracer steps to the replay schema; tolerate legacy steps."""
    normalized = []
    for i, step in enumerate(steps):
        stack = []
        for f in (step.get("stack") or []):
            stack.append({
                "func":  f.get("func", "<module>"),
                "cur":   f.get("cur", f.get("line", 0)),
                "line":  f.get("line", 0),
                "args":  f.get("args"),
            })
        normalized.append({
            "stepId":     i,
            "line":       step.get("line") or 0,
            "event":      step.get("event", "line"),
            "func":       step.get("func", "<module>"),
            "locals":     step.get("locals", {}),
            "output":     step.get("output", ""),
            "outputDelta": step.get("delta"),
            "stack":      stack,
            "callArgs":   step.get("args"),
            "returnVal":  step.get("arg"),
            "prompt":     step.get("prompt"),
            "value":      step.get("value"),
            "condition":  step.get("condition"),
        })
    return normalized
