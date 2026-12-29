"""Bounded independent text providers for public market editorial only."""
import logging, os, threading, time
import requests
from cloudflare_ai import AgentError, cloudflare_request, configured

MODEL = "gemini-3.1-flash-lite"
_URL = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent"
_ARTICLE_SCHEMA = {
    "type":"object", "properties":{
        "title":{"type":"string","description":"Tiêu đề số báo bằng tiếng Việt"},
        "articles":{"type":"array","maxItems":4,"items":{
            "type":"object","properties":{
                "i":{"type":"integer","minimum":0,"description":"Chỉ số chính xác i của nguồn"},
                "brand":{"type":"string","description":"Tên hãng trong nguồn, không phải tên báo"},
                "title":{"type":"string","description":"Tiêu đề tiếng Việt"},
                "signal":{"type":"string","description":"Sapo 120–300 ký tự, viết bằng tiếng Việt; chỉ dữ kiện kiểm chứng"},
                "analysis":{"type":"string","description":"Thân bài 180–380 ký tự; phân tích đúng chủ đề, không đề xuất cho dalgom coffee"},
                "limit":{"type":"string","description":"Giới hạn dùng kiểm định nội bộ"},
                "evidence":{"type":"array","minItems":2,"maxItems":2,
                            "items":{"type":"integer","minimum":1},
                            "description":"Chính xác HAI số nguyên khác nhau, lấy từ số n của hai đoạn nguồn chứa dữ kiện trong bài. Không viết trích dẫn hoặc chuỗi."}},
            "required":["i","brand","title","signal","analysis","limit","evidence"]}},
        "proposals":{"type":"array","maxItems":2,"items":{
            "type":"object","properties":{"title":{"type":"string"},"text":{"type":"string"}},
            "required":["title","text"]}}},
    "required":["title","articles","proposals"]
}

_lock = threading.Lock()
_blocked = {"gemini": 0.0, "cloudflare": 0.0}

def gemini_configured():
    return bool(os.environ.get("GEMINI_API_KEY", "").strip())

def _gemini(payload):
    messages = payload.get("messages", [])
    if len(messages) != 2 or [m.get("role") for m in messages] != ["system", "user"] or not all(isinstance(m.get("content"), str) for m in messages):
        raise AgentError("Invalid public editorial payload", 400)
    data = {"systemInstruction": {"parts": [{"text": messages[0]["content"]}]},
            "contents": [{"role": "user", "parts": [{"text": messages[1]["content"]}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseJsonSchema": _ARTICLE_SCHEMA, "temperature": 0.15,
                                 "maxOutputTokens": 6500, "candidateCount": 1}}
    try:
        res = requests.post(_URL, headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"].strip()},
                            json=data, timeout=(5, 85), allow_redirects=False)
    except requests.RequestException:
        raise AgentError("Gemini network unavailable", 502) from None
    if not res.ok:
        logging.warning("DALGOM GEMINI editorial HTTP=%s", res.status_code)
        raise AgentError("Gemini editorial unavailable", 429 if res.status_code == 429 else 503 if res.status_code in (401,403,503) else 502)
    try:
        c = res.json()["candidates"][0]
        if c.get("finishReason") != "STOP": raise ValueError()
        result = "".join(p["text"] for p in c["content"]["parts"] if not p.get("thought") and isinstance(p.get("text"), str))
        if not result.strip(): raise ValueError()
    except (KeyError, IndexError, TypeError, ValueError):
        raise AgentError("Gemini editorial response incomplete", 502) from None
    return {"choices": [{"message": {"content": result}}]}

def request_editorial(payload):
    # Existing Dalgom AI Studio free-tier key, no new billing or credentials.
    last = AgentError("Editorial providers unavailable", 503)
    for name in ("gemini", "cloudflare"):
        with _lock:
            if _blocked[name] > time.monotonic(): continue
        if name == "gemini" and not gemini_configured(): continue
        if name == "cloudflare" and not configured(): continue
        try:
            result = _gemini(payload) if name == "gemini" else cloudflare_request("/v1/chat/completions", json=payload, timeout=(5, 85))
            logging.info("DALGOM editorial provider=%s ok", name)
            return result, MODEL if name == "gemini" else payload["model"]
        except AgentError as exc:
            if exc.code not in (429, 502, 503): raise
            last = exc
            with _lock:
                _blocked[name] = time.monotonic() + (3600 if exc.code == 429 else 600)
            logging.warning("DALGOM editorial provider=%s unavailable code=%s", name, exc.code)
    raise last
