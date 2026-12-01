import os, secrets, hmac, io, base64, threading, logging
from flask import Flask, request, session, redirect, send_from_directory, jsonify, render_template_string, abort, url_for, send_file
from PIL import Image, ImageOps, ImageDraw
import requests
app=Flask(__name__,static_folder=None)
app.secret_key=os.environ.get('SESSION_SECRET') or secrets.token_hex(32)
app.config.update(MAX_CONTENT_LENGTH=25*1024*1024, SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax', SESSION_COOKIE_SECURE=bool(os.environ.get('RENDER')))
WEB=os.path.join(os.path.dirname(__file__),'web')
@app.before_request
def guard():
    if request.path in ('/login','/health','/manifest.webmanifest','/sw.js','/icon-192.png','/icon-512.png'): return
    if not os.environ.get('APP_PASSWORD'): return ('Cần cấu hình APP_PASSWORD trên server.',503)
    if not session.get('ok'):
        if request.path.startswith('/api/'): return jsonify(error='Hãy đăng nhập lại.'),401
        return redirect('/login')
@app.after_request
def headers(r):
    r.headers['X-Content-Type-Options']='nosniff'; r.headers['Referrer-Policy']='same-origin';r.headers['Cache-Control']='no-store'; return r
@app.route('/health')
def health():
    return 'ok'
@app.route('/login',methods=['GET','POST'])
def login():
    error=''
    if request.method=='POST':
        pw=os.environ.get('APP_PASSWORD','')
        if pw and hmac.compare_digest(request.form.get('password','').encode(),pw.encode()):
            session.clear();session['ok']=True;session['csrf']=secrets.token_urlsafe(32);return redirect('/')
        error='Sai mật khẩu hoặc server chưa được cấu hình.'
    return render_template_string('''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png"><title>Dalgom Studio</title><style>body{background:#f5e8da;font:16px system-ui;color:#56382c;display:grid;place-items:center;min-height:95vh;margin:0}main{background:#fffaf3;padding:28px;border-radius:24px;width:min(330px,80vw)}input,button{box-sizing:border-box;width:100%;padding:13px;font:inherit;border-radius:10px;border:1px solid #c9ad96;margin:8px 0}button{background:#962e40;color:white;border:0}</style><main><small>달곰 · PRIVATE STUDIO</small><h1>dalgom coffee.</h1><p>Nhập mật khẩu riêng của chủ quán.</p><form method="post"><input name="password" type="password" required autocomplete="current-password" placeholder="Mật khẩu"><button>Vào studio</button></form><p>{{error}}</p></main></html>''',error=error)
@app.route('/logout',methods=['POST'])
def logout(): session.clear();return redirect('/login')
@app.route('/')
def home(): return send_from_directory(WEB,'index.html')
@app.route('/studio')
def studio(): return send_from_directory(WEB,'studio.html')
@app.route('/<any("manifest.webmanifest","sw.js","icon-192.png","icon-512.png"):asset>')
def assets(asset):
    if asset.startswith('icon-') and not os.path.exists(os.path.join(WEB,asset)):
        size=192 if asset=='icon-192.png' else 512
        im=Image.new('RGB',(size,size),'#962e40')
        d=ImageDraw.Draw(im)
        def oval(coords,color):
            d.ellipse(tuple(round(x*size/100) for x in coords),fill=color)
        oval((17,16,43,42),'#c99b70');oval((57,16,83,42),'#c99b70')
        oval((22,23,78,79),'#d8b28c')
        oval((35,48,42,55),'#4d352d');oval((58,48,65,55),'#4d352d')
        oval((37,56,63,72),'#f4dbc0');oval((46,56,54,62),'#4d352d')
        buf=io.BytesIO();im.save(buf,'PNG');buf.seek(0);return send_file(buf,mimetype='image/png')
    return send_from_directory(WEB,asset)
@app.route('/api/status')
def status():
    return jsonify(ready=False, mode='chatgpt_plus', csrf=session.get('csrf'))

@app.route('/api/check')
def api_check():
    return jsonify(state='disabled', message='API trả phí đã tắt.')


def read_image(f):
    if not f: raise ValueError('Thiếu ảnh.')
    with Image.open(f.stream) as im:
        if im.format not in ('JPEG','PNG','WEBP') or im.width*im.height>40000000:
            raise ValueError('Ảnh không hợp lệ hoặc quá 40 megapixel.')
        im=ImageOps.exif_transpose(im).convert('RGB')
        im.thumbnail((2560,2560))
        b=io.BytesIO();im.save(b,'JPEG',quality=96);return b.getvalue()

@app.route('/api/edit',methods=['POST'])
def edit():
    return jsonify(error='API trả phí đã bị vô hiệu hóa. Hãy sử dụng ChatGPT Plus.'),403
@app.errorhandler(413)
def too_big(e): return jsonify(error='Tổng dung lượng tải lên tối đa 25 MB.'),413
from insight import snapshot as insight_snapshot, answer as insight_answer

@app.route('/api/insight/feed')
def insight_feed():
    return jsonify(insight_snapshot())

@app.route('/api/insight/ask', methods=['POST'])
def insight_ask():
    if not hmac.compare_digest(str(request.headers.get('X-CSRF-Token','')),str(session.get('csrf') or 'missing')):
        return jsonify(error='Phiên đăng nhập không hợp lệ. Hãy tải lại trang.'),403
    data=request.get_json(silent=True) or {}
    if not isinstance(data,dict): return jsonify(error='Yêu cầu không hợp lệ.'),400
    q=data.get('question')
    if not isinstance(q,str) or not q.strip() or len(q)>1000: return jsonify(error='Nhập câu hỏi từ 1 đến 1000 ký tự.'),400
    region=data.get('region','all')
    if region not in ('all','hn','kr','cn','tw','sea','world'): region='all'
    return jsonify(insight_answer(q.strip(),region))


# Daily research is published separately from app code, so updates do not redeploy the app.
import json, time
from datetime import datetime, timezone, timedelta
_daily_lock=threading.Lock()
_daily_cache={"report":None,"checked":0,"error":None,"busy":False}
try:
    with open(os.path.join(os.path.dirname(__file__),"insight_daily.json"),encoding="utf-8") as f:
        _daily_cache["report"]=json.load(f)
except Exception: app.logger.warning("Insight daily fallback unavailable")


_REPORT_BRANCH = "insight-daily-data"
_REPO = "longngo-2/Dalgom-Marketing-team"
_archive = {}
_archive_checked = 0
_archive_commits = set()

def _compact_report(report):
    datetime.strptime(report["date"], "%Y-%m-%d")
    if report.get("version") != 1 or not isinstance(report.get("items"), list):
        raise ValueError("Invalid daily brief")
    fields = ("title", "region", "category", "signal", "why", "short_action", "action", "recipe", "cons")
    return {
        "date": report["date"], "summary": report.get("summary", ""),
        "commentary_metrics": report.get("commentary_metrics"),
        "items": [{k: row[k] for k in fields if k in row} for row in report["items"][:20]]
    }

def _refresh_archive():
    global _archive_checked
    if _archive_checked and time.monotonic() - _archive_checked < 3600:
        return
    pending = {}
    visited = set()
    endpoint = f"https://api.github.com/repos/{_REPO}/commits"
    params = {"sha": _REPORT_BRANCH, "path": "insight_daily.json", "per_page": 30}
    while endpoint and len(pending) < 30:
        response = requests.get(endpoint, params=params, timeout=(4, 8))
        response.raise_for_status()
        reached_known = False
        for commit in response.json():
            sha = commit["sha"]
            if sha in _archive_commits:
                reached_known = True
                break
            raw = requests.get(f"https://raw.githubusercontent.com/{_REPO}/{sha}/insight_daily.json", timeout=(4, 8))
            if raw.status_code != 404:
                raw.raise_for_status()
                entry = _compact_report(raw.json())
                pending.setdefault(entry["date"], entry)
            visited.add(sha)
            if len(pending) >= 30:
                break
        endpoint = None if reached_known else response.links.get("next", {}).get("url")
        params = None
    with _daily_lock:
        _archive.update(pending)
        for day in sorted(_archive, reverse=True)[30:]:
            del _archive[day]
        _archive_commits.update(visited)
    _archive_checked = time.monotonic()

def _pull_daily():
    try:
        url="https://raw.githubusercontent.com/longngo-2/Dalgom-Marketing-team/insight-daily-data/insight_daily.json"
        with requests.get(url,timeout=(4,8),stream=True,headers={"Cache-Control":"no-cache"}) as res:
            res.raise_for_status()
            data=bytearray()
            for chunk in res.iter_content(16384):
                data.extend(chunk)
                if len(data)>250000: raise ValueError("report too large")
        report=json.loads(data)
        if report.get("version")!=1 or not isinstance(report.get("items"),list) or len(report["items"])>20 or not isinstance(report.get("date"),str): raise ValueError("invalid report")
        datetime.strptime(report["date"],"%Y-%m-%d")
        with _daily_lock:
            old=_daily_cache["report"]
            if not old or report["date"]>=old["date"]: _daily_cache["report"]=report
            _daily_cache["error"]=None
        try:
            _refresh_archive()
        except (requests.RequestException, KeyError, ValueError, TypeError):
            app.logger.warning("Daily brief archive refresh deferred")
    except Exception:
        with _daily_lock: _daily_cache["error"]="Chưa kết nối được nguồn bản tin. Đang giữ bản tin gần nhất."
    finally:
        with _daily_lock: _daily_cache["checked"]=time.monotonic();_daily_cache["busy"]=False

@app.route("/api/insight/daily")
def insight_daily():
    with _daily_lock:
        if not _daily_cache["busy"] and (not _daily_cache["checked"] or time.monotonic()-_daily_cache["checked"]>120):
            _daily_cache["busy"]=True
            threading.Thread(target=_pull_daily,daemon=True).start()
        now=datetime.now(timezone(timedelta(hours=7)))
        expected=(now if now.hour>=9 else now-timedelta(days=1)).date().isoformat()
        report=_daily_cache["report"]
        history = dict(_archive)
        if report:
            history[report["date"]] = _compact_report(report)
        return jsonify(history=[history[d] for d in sorted(history, reverse=True)[:30]],report=report,expected=expected,stale=not report or report["date"]<expected,checking=_daily_cache["busy"],error=_daily_cache["error"])

if __name__=='__main__':app.run(host='0.0.0.0',port=int(os.environ.get('PORT',8000)))
