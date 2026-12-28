import os, secrets, hmac, io, base64, threading, logging
from flask import Flask, request, session, redirect, send_from_directory, jsonify, render_template_string, abort, url_for, send_file
from PIL import Image, ImageOps, UnidentifiedImageError
from cloudflare_ai import AgentError, IMAGE_MODEL, VISION_MODEL, configured as cloudflare_configured, edit_image
from shop_menu import MENU_GROUPS
from photo_relay import WORKER_ENDPOINTS as PHOTO_WORKER_ENDPOINTS, PhotoJobs, create_photo_blueprint
from dalgom_agents import generate as agent_generate, status as agent_status, ROLE, brand_copy, report_copy
from paper_reader_policy import clean_issue
import requests
import public_fanpage
import zipfile
app=Flask(__name__,static_folder=None)
app.secret_key=os.environ.get('SESSION_SECRET') or secrets.token_hex(32)
app.config.update(MAX_CONTENT_LENGTH=25*1024*1024, SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax', SESSION_COOKIE_SECURE=bool(os.environ.get('RENDER')))
WEB=os.path.join(os.path.dirname(__file__),'web')
@app.before_request
def guard():
    if request.path in ('/login','/health','/gau-ready','/api/insight/push-check','/api/insight/auto-tick','/manifest.webmanifest','/sw.js','/icon-192.png','/icon-512.png','/bear-maskable.png','/dalgom-bear.webp','/favicon.ico'): return
    if request.endpoint in PHOTO_WORKER_ENDPOINTS or request.endpoint in ('publish_report','publication_manifest'): return
    if request.endpoint in ('paper_requests.claim','paper_requests.finish','paper_requests.probe','paper_requests.probe_status','paper_requests.activate'): return
    if not os.environ.get('APP_PASSWORD'): return ('Cần cấu hình APP_PASSWORD trên server.',503)
    if not session.get('ok'):
        if request.path.startswith('/api/'): return jsonify(error='Hãy đăng nhập lại.'),401
        return redirect('/login')
@app.after_request
def headers(r):
    if request.path.startswith('/api/'):
        ref = secrets.token_hex(4)
        r.headers['X-Request-ID'] = ref
        if r.status_code >= 400 or request.method == 'POST':
            app.logger.warning("STUDIO ref=%s route=%s status=%d", ref, request.url_rule, r.status_code)
    if request.path in ('/', '/login', '/gau-ready'):
        r.headers['X-Gau-Origin'] = '1'
    r.headers['X-Content-Type-Options']='nosniff'; r.headers['Referrer-Policy']='same-origin';r.headers['Cache-Control']='no-store'; return r
@app.get('/gau-ready')
def gau_ready():
    return '', 204

@app.route('/health')
def health():
    pub_ready=_pub_available()
    history=_pub_history() if pub_ready else fabi_reports._a01_history()
    local_today=datetime.now(timezone(timedelta(hours=7))).date()
    previous_month_end=local_today.replace(day=1)-timedelta(days=1)
    return jsonify(status="ok", release="studio-20261222.refresh1", app_build=os.environ.get("RENDER_GIT_COMMIT", "studio-20261222.refresh1"), fabi_daily_slots=True,
                   agent_workflows=len(agent_status()["workflows"]),
                   photo_relay=bool(_gau_queue and len(_photo_key)>=48),
                   paper_push=bool(os.environ.get("PAPER_PUSH_REDIS") and os.environ.get("PAPER_PUSH_VAPID")),
                   gau_relay=bool(_gau_queue and _gau_open()),
                   fabi_monthly_history=True, publication_ingest=pub_ready,
                   fabi_monthly_fresh=max(history,default='')>=previous_month_end.isoformat())
@app.route('/login',methods=['GET','POST'])
def login():
    error=''
    if request.method=='POST':
        pw=os.environ.get('APP_PASSWORD','')
        if pw and hmac.compare_digest(request.form.get('password','').encode(),pw.encode()):
            session.clear();session['ok']=True;session['csrf']=secrets.token_urlsafe(32);return redirect('/')
        error='Sai mật khẩu hoặc server chưa được cấu hình.'
    return render_template_string('''<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" type="image/png" href="/icon-192.png?v=bear"><link rel="apple-touch-icon" href="/icon-192.png?v=bear">
<link rel="preload" as="image" href="/dalgom-bear.webp"><meta name="theme-color" content="#ffffff"><title>Đăng nhập · dalgom coffee</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:20px;min-height:100vh;min-height:100svh;display:grid;place-items:center;background:#f5e8da;color:#56382c;font:16px/1.45 system-ui}
main{width:min(100%,360px);border-radius:24px;background:white;padding:22px clamp(18px,6vw,32px);text-align:center}
img{display:block;width:min(78%,220px,34svh);height:auto;margin:0 auto 16px}h1{font-size:1.25rem;margin:0 0 12px}
input,button{width:100%;font:inherit;padding:12px;border-radius:10px}input{border:1px solid #bda18a}
button{margin-top:10px;background:#962e40;color:white;border:0;cursor:pointer}.error{color:#93273b}
</style></head><body><main>
<img src="/dalgom-bear.webp" width="1536" height="1536" alt="Gấu cầm bảng dalgom coffee" fetchpriority="high">
<h1>Đăng nhập studio</h1><form method="post"><input name="password" type="password" required autocomplete="current-password" aria-label="Mật khẩu" placeholder="Mật khẩu">
<button type="submit">Vào studio</button></form>{% if error %}<p class="error" role="alert">{{error}}</p>{% endif %}
</main></body></html>''',error=error)
@app.route('/logout',methods=['POST'])
def logout(): session.clear();return redirect('/login')
@app.route('/')
def home():
    # Owner-only R&D is supplied by service configuration, never by the public repository.
    import json
    raw = os.environ.get('PRIVATE_RECIPE_TRIAL_V1', '')
    if not raw or len(raw) > 8000:
        return send_from_directory(WEB, 'index.html')
    try:
        data = json.loads(raw)
        assert isinstance(data, dict) and data.get('id') == 'coco-matcha-trial-1220'
        payload = json.dumps(data, ensure_ascii=True, allow_nan=False).replace('<', r'\u003c')
    except (ValueError, TypeError, AssertionError):
        return send_from_directory(WEB, 'index.html')
    marker = '<!-- PRIVATE_RECIPE_TRIAL -->'
    with open(os.path.join(WEB, 'index.html'), encoding='utf-8') as source:
        page = source.read()
    node = '<script type="application/json" id="private-recipe-trial">' + payload + '</script>'
    return app.response_class(page.replace(marker, node, 1), mimetype='text/html')
@app.get('/paper-launch-icon.webp')
def paper_launch_icon():
    # Owner-supplied art stays private, behind the same sign-in as the webapp.
    encoded=os.environ.get('PAPER_LAUNCH_ICON_V1','')
    if not encoded or len(encoded)>48000:
        abort(404)
    try:
        bitmap=base64.b64decode(encoded,validate=True)
    except ValueError:
        abort(404)
    if not (bitmap.startswith(b'RIFF') and bitmap[8:12]==b'WEBP'):
        abort(404)
    return send_file(io.BytesIO(bitmap),mimetype='image/webp')

@app.route('/dalgom-menu.webp')
def shop_menu(): return send_from_directory(WEB,'dalgom-menu.webp')

@app.get('/api/recipes/prices')
def recipe_prices():
    # Business data stays in service configuration, behind the login guard.
    import zlib, json
    try:
        config = json.loads(zlib.decompress(base64.b64decode(os.environ['RECIPE_PRICES_V1'], validate=True)))
        if config['version'] == 1 and config['prices'] and config['options']:
            return jsonify(config)
    except (KeyError, ValueError, zlib.error, TypeError):
        pass
    return jsonify(error="Chưa tải được bảng giá nội bộ."), 503

@app.get('/api/shop/menu')
def shop_menu_data():
    return jsonify(groups=[
        {"name": group, "items": [{"name": name, "price": price * 1000} for name, price in items]}
        for group, items in MENU_GROUPS
    ])

@app.route('/studio')
def studio(): return send_from_directory(WEB,'studio.html')
@app.route('/favicon.ico')
def favicon():
    return send_from_directory(WEB,'icon-192.png',mimetype='image/png')

@app.route('/<any("manifest.webmanifest","sw.js","icon-192.png","icon-512.png","bear-maskable.png","dalgom-bear.webp"):asset>')
def assets(asset):
    return send_from_directory(WEB,asset)
@app.get('/marketing-work.js')
def marketing_script():
    return send_from_directory(WEB, 'marketing-work.js')

@app.get('/api/marketing-skill/<slug>')
def marketing_skill(slug):
    if not slug.isascii() or not slug.replace('-', '').isalpha():
        abort(404)
    with zipfile.ZipFile(os.path.join(os.path.dirname(WEB), 'marketing-skills.zip')) as guides:
        try:
            skill = guides.read(f'skills/{slug}/SKILL.md').decode()
        except KeyError:
            abort(404)
        return jsonify(skill=skill, context=guides.read('product-marketing.md').decode())

@app.route('/api/status')
def status():
    with _image_lock:
        used = _image_state['used'] if _image_state['day'] == datetime.now(timezone.utc).date().isoformat() else 0
    return jsonify(ready=cloudflare_configured(), remaining=max(0, 8-used), mode='cloudflare', csrf=session.get('csrf'))

@app.route('/api/check')
def api_check():
    ready = cloudflare_configured()
    return jsonify(state='configured' if ready else 'missing', message='Đã có cấu hình Workers AI.' if ready else 'Chưa có cấu hình Workers AI.')


def read_image(f):
    if not f: raise ValueError('Thiếu ảnh.')
    with Image.open(f.stream) as im:
        if im.format not in ('JPEG','PNG','WEBP') or im.width*im.height>40000000:
            raise ValueError('Ảnh không hợp lệ hoặc quá 40 megapixel.')
        im=ImageOps.exif_transpose(im).convert('RGB')
        # Workers AI limits each input dimension to less than 512 px. The browser retains the original.
        im.thumbnail((511, 511), Image.Resampling.LANCZOS)
        b = io.BytesIO()
        im.save(b, 'JPEG', quality=96, subsampling=0)
        return b.getvalue()


_image_lock = threading.Lock()
_image_state = {"day": "", "used": 0, "active": False}
_image_sizes = {
    "1024x1280": (768, 960), "1024x1024": (1024, 1024), "1008x1792": (576, 1024),
    "1024x1536": (640, 960), "1536x1024": (960, 640), "2048x2560": (1024, 1280),
}

@app.route('/api/edit',methods=['POST'])
def edit():
    if not valid_csrf():
        return jsonify(error='Phiên đăng nhập không hợp lệ. Hãy tải lại trang.'), 403
    if not cloudflare_configured():
        return jsonify(error='Chưa cấu hình Cloudflare Workers AI.'), 503
    prompt = request.form.get('prompt', '').strip()
    mode = request.form.get('mode', 'edit')
    size = _image_sizes.get(request.form.get('size', '1024x1280'))
    if mode not in ('edit', 'background') or not prompt or len(prompt) > 3500 or size is None:
        return jsonify(error='Nhập yêu cầu chỉnh ảnh từ 1 đến 3.500 ký tự và chọn tỷ lệ hợp lệ.'), 400
    try:
        original = read_image(request.files.get('original')) if mode == 'edit' else None
        reference_file = request.files.get('reference')
        reference = read_image(reference_file) if reference_file else None
    except (UnidentifiedImageError, Image.DecompressionBombError, ValueError, OSError):
        return jsonify(error='Chọn ảnh JPG, PNG hoặc WebP hợp lệ, tối đa 40 megapixel mỗi ảnh.'), 400
    day = datetime.now(timezone.utc).date().isoformat()
    with _image_lock:
        if _image_state["day"] != day:
            _image_state.update(day=day, used=0)
        if _image_state["active"]:
            return jsonify(error='Studio đang xử lý một ảnh. Hãy thử lại khi ảnh đó hoàn tất.'), 429
        if _image_state["used"] >= 8:
            return jsonify(error='dalgom coffee đã dùng hết 8 lượt chỉnh ảnh AI hôm nay. Lượt đặt lại lúc 07:00 giờ Việt Nam.'), 429
        _image_state["active"] = True
    if mode == 'background':
        brief = (
            "Generate only the empty background plate for a premium beverage product photograph. "
            "Leave the central foreground open, with a tabletop or floor near the lower eighth of the frame. "
            "Exclude drinks, cups, plates, products, people, lettering, logos and watermarks, including those "
            "from the optional style reference. Background design, surfaces and lighting requested: " + prompt
        )
    else:
        brief = (
            "Edit only the requested part of input image 0 for dalgom coffee. Spell the shop name in lowercase. Preserve framing, lighting, cup shape, white handwritten logo, Korean line, heart, background and ice. Do not add a lid, toppings or garnish "
            "unless the user explicitly requests a change. Use image 1 only as a style reference when provided. "
            "Do not invent prices, discount labels, or watermarks. User instructions: " + prompt
        )
    try:
        image = edit_image(original, reference, brief, size)
        with _image_lock:
            _image_state['used'] += 1
        return send_file(image, mimetype='image/png', download_name='dalgom-ai.png')
    except AgentError as e:
        return jsonify(error=str(e)), e.code
    finally:
        with _image_lock:
            _image_state["active"] = False
@app.errorhandler(413)
def too_big(e): return jsonify(error='Tổng dung lượng tải lên tối đa 25 MB.'),413
from insight import snapshot as insight_snapshot, answer as insight_answer
from insight_vi import localize, selection, validated_articles, saved_news, MODES, SCRIPT
from public_articles import stories as publisher_stories

@app.route('/api/insight/feed')
def insight_feed():
    return jsonify(insight_snapshot())


@app.post('/api/insight/feed')
def insight_feed_vi():
    if not valid_csrf():
        return jsonify(error='Phiên đăng nhập không hợp lệ. Hãy tải lại trang.'),403
    options=request.get_json(silent=True) or {}
    mode=options.get("market","world") if isinstance(options,dict) else None
    if mode not in MODES:return jsonify(error="Phạm vi không hợp lệ."),400
    data=insight_snapshot()
    if data["running"] and not data["items"]:
        return jsonify(items=[],errors=[],running=True,updated=None)
    with _daily_lock:
        papers=[_daily_cache.get("report")]+[_archive[k] for k in sorted(_archive,reverse=True)[:7]]
    relevant=[r for r in data['items'] if mode=='world' or r.get('region')==mode or (mode=='vn' and r.get('region')=='hn')]
    try:sources=publisher_stories(mode)
    except Exception:sources=[]
    pool=sources+relevant+saved_news(papers)
    chosen=selection(pool,mode)
    rows=localize(chosen,agent_generate)
    results=[x for x in rows if x['title']]
    return jsonify(items=results,untranslated=len(rows)-len(results),errors=data['errors'],
                   running=data['running'],updated=data['updated'])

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
import re
from redis.exceptions import RedisError

import hashlib
from datetime import date

_PUB_PREFIX = "gau:publication:v1:"
_PUB_KINDS = {"market", "fabi-day", "fabi-history", "fabi-week"}
_PUB_MAX_BYTES = 256_000

def _pub_integer(v):
    return type(v) is int and 0 <= v <= 10**13

def _pub_validate(kind, obj, now):
    if kind not in _PUB_KINDS or not isinstance(obj, dict):
        raise ValueError("invalid publication kind")
    key = "end" if kind == "fabi-week" else "date"
    if kind == "fabi-history":
        if obj.get("version") != 1 or obj.get("shop") != "dalgom coffee":
            raise ValueError("wrong shop")
        days = obj.get("days")
        if not isinstance(days, dict) or not 1 <= len(days) <= 120:
            raise ValueError("invalid history")
        for d, vals in days.items():
            if date.fromisoformat(d).isoformat() != d or d >= now.isoformat() or not isinstance(vals, list) or len(vals) != 2 or not all(_pub_integer(v) for v in vals):
                raise ValueError("invalid history date or amounts")
        return "history"
    stamp = obj.get(key)
    d = date.fromisoformat(stamp)
    if d.isoformat() != stamp or d > now or (kind != "market" and d == now):
        raise ValueError("open or invalid day")
    if kind == "market":
        if obj.get("version") != 1 or not isinstance(obj.get("items"), list) or not 1 <= len(obj["items"]) <= 40:
            raise ValueError("invalid market issue")
        if not all(isinstance(x, dict) and isinstance(x.get("title"), str) and bool(x["title"].strip()) for x in obj["items"]):
            raise ValueError("invalid article")
        if any(k in obj for k in ("sales", "fabi", "ledger", "revenue_editions", "orders", "net")):
            raise ValueError("private fields in market issue")
    if kind == "fabi-day":
        if not set(obj) <= {"date","net","orders","items","shifts"} or not _pub_integer(obj.get("net")) or not _pub_integer(obj.get("orders")):
            raise ValueError("invalid FABi totals")
        items=obj.get("items")
        if not isinstance(items,list) or len(items)>500:
            raise ValueError("invalid items")
        seen=set()
        for item in items:
            if not isinstance(item,list) or len(item)!=4:
                raise ValueError("invalid row")
            sku,label,qty,net=item
            if not all(isinstance(x,str) and 0<len(x)<=180 for x in (sku,label)) or sku in seen or sku in ("__proto__","prototype","constructor") or not _pub_integer(qty) or not _pub_integer(net):
                raise ValueError("invalid item")
            seen.add(sku)
        if sum(x[3] for x in items)!=obj["net"] or (obj["orders"]==0 and obj["net"]!=0):
            raise ValueError("unreconciled items")
        if "shifts" in obj:
            s=obj["shifts"]
            if not isinstance(s,dict) or set(s)!={"reference","current","previous"} or (d-date.fromisoformat(s["reference"])).days!=7:
                raise ValueError("invalid shift reference")
            for group in ("current","previous"):
                if not isinstance(s[group], list) or len(s[group])!=4 or not all(isinstance(p,list) and len(p)==2 and all(_pub_integer(x) for x in p) for p in s[group]):
                    raise ValueError("invalid shift data")
            if [sum(p[i] for p in s["current"]) for i in (0,1)] != [obj["net"],obj["orders"]]:
                raise ValueError("unreconciled current shifts")
    if kind == "fabi-week":
        if d.weekday()!=6 or not isinstance(obj.get("title"),str) or not 0<len(obj["title"])<=150:
            raise ValueError("invalid weekly issue")
        for side in ("current","reference"):
            if not isinstance(obj.get(side),dict) or not all(_pub_integer(obj[side].get(k)) and obj[side][k]>0 for k in ("net","orders","qty")):
                raise ValueError("invalid weekly totals")
        sections=obj.get("sections")
        if not isinstance(sections,list) or not 1<=len(sections)<=8 or not all(isinstance(s,list) and len(s)==2 and all(isinstance(t,str) and 0<len(t)<=1400 for t in s) for s in sections):
            raise ValueError("invalid weekly sections")
    return stamp

class _PublicationStore:
    def __init__(self, redis):
        self.redis=redis
    def put(self, kind, obj, now):
        stamp=_pub_validate(kind,obj,now)
        raw=json.dumps(obj,ensure_ascii=False,separators=(",",":"),sort_keys=True)
        if len(raw.encode())>_PUB_MAX_BYTES:
            raise ValueError("publication too large")
        self.redis.hset(_PUB_PREFIX+kind,stamp,raw)
        return {"kind":kind,"date":stamp,"digest":hashlib.sha256(raw.encode()).hexdigest()}
    def read(self, kind, stamp):
        if kind not in _PUB_KINDS:
            return None
        raw=self.redis.hget(_PUB_PREFIX+kind,stamp)
        return json.loads(raw) if raw else None
    def list(self, kind):
        if kind not in _PUB_KINDS:
            return {}
        return {k:json.loads(v) for k,v in self.redis.hgetall(_PUB_PREFIX+kind).items()}
    def authenticate(self, provided, secret):
        return isinstance(secret,str) and len(secret)>=48 and isinstance(provided,str) and hmac.compare_digest(provided.encode(),("Bearer "+secret).encode())

def _pub_configured():
    """Live cache only. The publisher retains its independent private archive."""
    import os
    from redis import Redis
    from redis.retry import Retry
    from redis.backoff import NoBackoff
    url=os.environ.get("PAPER_PUSH_REDIS","")
    return _PublicationStore(Redis.from_url(url,decode_responses=True,socket_timeout=1,socket_connect_timeout=1,retry=Retry(NoBackoff(),0))) if url else None

def _pub_stored(kind, stamp):
    try:
        store=_pub_configured()
        return store.read(kind,stamp) if store else None
    except Exception:
        return None

def _pub_stored_list(kind):
    try:
        store=_pub_configured()
        return store.list(kind) if store else {}
    except Exception:
        return {}

def _pub_available():
    try:
        s=_pub_configured()
        return bool(s and len(os.environ.get("GAU_PUBLICATION_KEY",""))>=48 and s.redis.ping())
    except Exception:
        return False

def _pub_history():
    result=fabi_reports._a01_history()
    obj=_pub_stored("fabi-history","history")
    if obj is None:
        return result
    try:
        _pub_validate("fabi-history",obj,datetime.now(timezone(timedelta(hours=7))).date())
        return {**result,**obj["days"]}
    except (TypeError,ValueError,KeyError,AttributeError):
        return result

_PUB_PAPER_DAY=re.compile(r"FABI_PAPER_DAY_([0-9]{2})")
def _pub_records(ledger, issue):
    """Merge private, reconciled nightly reports without altering the original snapshot."""
    days = dict((ledger or {}).get('days', {}))
    catalog = dict((ledger or {}).get('catalog', {}))
    for k, totals in _pub_history().items():
        if k >= issue.isoformat():
            continue
        # Keep reconciled product detail only if its A01 totals still match.
        if k not in days or days[k]['s']!=totals:
            days[k]={'s':totals,'p':None}
    live=_pub_stored_list("fabi-day")
    # Keep old environment snapshots available, let authenticated data replace same dates only.
    slots=list(os.environ.items())
    for stamp,row in live.items():
        try:
            day=date.fromisoformat(stamp)
            slots.append((f"FABI_PAPER_DAY_{day.toordinal()%42:02d}",json.dumps(row,ensure_ascii=False)))
        except (ValueError,TypeError):
            continue
    for key, raw in slots:
        match = _PUB_PAPER_DAY.fullmatch(key)
        if match is None or len(raw) > 64_000:
            continue
        try:
            row = json.loads(raw)
            day = date.fromisoformat(row['date'])
            if day.isoformat() != row['date'] or day.toordinal() % 42 != int(match[1]):
                continue
            # Never accept an open business day. The API validates the issue date independently.
            if day >= issue:
                continue
            net, orders = fabi_reports._metrics([row['net'], row['orders']], 2)
            if orders < 0 or not isinstance(row['items'], list) or len(row['items']) > 500:
                continue
            items, labels = {}, {}
            for sku, name, qty, amount in row['items']:
                if (not isinstance(sku, str) or not isinstance(name, str) or
                        not 0 < len(sku) <= 180 or not 0 < len(name) <= 180 or
                        sku in items or sku in ('__proto__', 'prototype', 'constructor')):
                    raise ValueError("Invalid FABi item labels")
                items[sku] = fabi_reports._metrics([qty, amount, amount], 3)
                labels[sku] = [name, '']
            if sum(v[1] for v in items.values()) != net or (orders == 0 and net != 0):
                continue
            days[day.isoformat()] = dict(s=[net, orders], p=items)
            # Optional aggregate checkout-time data, never invoice rows.
            shifts = row.get('shifts')
            if isinstance(shifts, dict):
                days[day.isoformat()]['shifts'] = shifts
            catalog.update(labels)
        except (TypeError, AttributeError, IndexError, KeyError, ValueError):
            continue
    return days, catalog


def _week_shift_totals(days, end):
    """Only combine validated minute-accurate C03 blocks for both weeks."""
    total={"current":[[0,0] for _ in range(4)],"reference":[[0,0] for _ in range(4)]}
    for i in range(7):
        d=end-timedelta(days=i)
        k=d.isoformat(); ref=(d-timedelta(days=7)).isoformat()
        block=days.get(k,{}).get("shifts")
        if not isinstance(block,dict) or block.get("reference")!=ref:return None
        for side,key,field in (("current",k,"current"),("reference",ref,"previous")):
            rows=block.get(field)
            if not isinstance(rows,list) or len(rows)!=4 or not all(isinstance(r,list) and len(r)==2 and all(type(v) is int and v>=0 for v in r) for r in rows):return None
            if [sum(r[j] for r in rows) for j in range(2)]!=days.get(key,{}).get("s"):return None
            for n,row in enumerate(rows):
                for j in range(2):total[side][n][j]+=row[j]
    return total


def _pub_paper(ledger, issue):
    """Private analysis; compare complete equal windows without imputing missing dates."""
    from calendar import monthrange

    days, catalog = _pub_records(ledger, issue)
    yesterday = issue - timedelta(days=1)
    monday = issue - timedelta(days=issue.weekday())
    end = monday - timedelta(days=1)
    cache = {}

    def sku_name(sku):
        label = catalog.get(sku, [sku])[0]
        return re.sub(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+", "", label).strip() or sku

    def period(last, width):
        lookup = (last, width)
        if lookup in cache:
            return cache[lookup]
        keys = [(last - timedelta(days=n)).isoformat() for n in range(width-1, -1, -1)]
        out = dict(start=keys[0], end=keys[-1], missing=[k for k in keys if k not in days], days=width)
        if out['missing']:
            return out
        net = orders = 0
        products = {}
        missing_items=[]
        for key in keys:
            amount, count = days[key]['s']
            net += amount
            orders += count
            day_products=days[key]['p']
            if day_products is None:
                missing_items.append(key)
                continue
            for sku, (qty, revenue, _) in day_products.items():
                v = products.setdefault(sku, [0, 0])
                v[0] += qty
                v[1] += revenue
        out.update(net=net, orders=orders, average=round(net/orders) if orders else None,
                   missing_items=missing_items, qty=None if missing_items else sum(v[0] for v in products.values()),
                   items=[] if missing_items else [dict(name=sku_name(sku), qty=v[0], net=v[1])
                          for sku, v in sorted(products.items(), key=lambda item: (-item[1][0], -item[1][1], item[0]))[:5]],
                   products=products)
        cache[lookup] = out
        return out

    def public(p):
        return {k:v for k,v in p.items() if k != "products"}

    def compare(label, a, b):
        out = dict(label=label, current=public(a), reference=public(b))
        # The authenticated report includes every reconciled SKU grouped by sold units.
        out["categories"] = fabi_reports.category_breakdown(a,b,catalog)
        if a["missing"] or b["missing"]:
            return out
        dn, do = a["net"]-b["net"], a["orders"]-b["orders"]
        percent = lambda delta, old: round(100*delta/old, 1) if old else None
        delta = dict(net=dn, orders=do, net_pct=percent(dn,b['net']),
                     orders_pct=percent(do,b['orders']),
                     average=(a['average']-b['average'] if a['average'] is not None and b['average'] is not None else None))
        if a['orders'] and b['orders']:
            volume = round(do*b['net']/b['orders'])
            delta.update(volume=volume, basket=dn-volume)
        if a['missing_items'] or b['missing_items']:
            out.update(delta=delta,gains=[],losses=[],product_complete=False)
            return out
        shifts = []
        for sku in a["products"].keys() | b["products"].keys():
            ac, an = a["products"].get(sku, (0, 0))
            bc, bn = b["products"].get(sku, (0, 0))
            if ac == bc and an == bn:
                continue
            ar = round(100*ac/a['orders'], 1) if a['orders'] else None
            br = round(100*bc/b['orders'], 1) if b['orders'] else None
            shifts.append(dict(name=sku_name(sku), this_qty=ac, old_qty=bc, delta_qty=ac-bc,
                               delta_net=an-bn, this_rate=ar, old_rate=br))
        out.update(delta=delta,product_complete=True,
                   gains=sorted((x for x in shifts if x['delta_net']>0),key=lambda x:(-x['delta_net'],x['name']))[:3],
                   losses=sorted((x for x in shifts if x['delta_net']<0),key=lambda x:(x['delta_net'],x['name']))[:3])
        return out

    def month_to_date(months):
        month_index=yesterday.year*12 + yesterday.month-1-months
        year, month0=divmod(month_index,12)
        month=month0+1
        span=min(yesterday.day,monthrange(year,month)[1])
        return period(date(yesterday.year,yesterday.month,span),span), period(date(year,month,span),span)

    daily=period(yesterday,1)
    weekly=period(end,7)
    previous=period(end-timedelta(days=7),7)
    rolling=compare("7 ngày vừa chốt so với 7 ngày trước đó",period(yesterday,7),period(yesterday-timedelta(days=7),7))
    weeks=compare("Tuần đã chốt so với tuần liền trước",weekly,previous)
    month1=compare("Từ đầu tháng so cùng số ngày tháng trước",*month_to_date(1))
    month2=compare("Từ đầu tháng so cùng số ngày của hai tháng trước",*month_to_date(2))
    shift_summary = None
    shift_day = yesterday.isoformat()
    reference_day = (yesterday-timedelta(days=7)).isoformat()
    candidate = days.get(shift_day,{}).get('shifts')
    if isinstance(candidate,dict) and candidate.get('reference') == reference_day:
        def valid_shifts(rows, expected):
            return (isinstance(rows,list) and len(rows)==4 and isinstance(expected,list) and
                    all(isinstance(r,list) and len(r)==2 and all(type(v) is int and v>=0 for v in r) for r in rows)
                    and [sum(r[i] for r in rows) for i in range(2)] == expected)
        a,b=candidate.get('current'),candidate.get('previous')
        if valid_shifts(a,days.get(shift_day,{}).get('s')) and valid_shifts(b,days.get(reference_day,{}).get('s')):
            shift_summary={'date':shift_day,'reference':reference_day,'current':a,'previous':b}
    return dict(snapshot=max(days,default=None),coverage_start=min(days,default=None),daily=public(daily),weekly=public(weekly),previous=public(previous),shift_summary=shift_summary,
                same_weekday=compare("Ngày chốt so cùng thứ tuần trước",daily,period(yesterday-timedelta(days=7),1)),
                comparisons=[rolling,weeks,month1,month2],weekly_shifts=_week_shift_totals(days,end))



def _pub_chat_ledger():
    base=fabi_reports.load()
    days,catalog=_pub_records(base,datetime.now(timezone(timedelta(hours=7))).date())
    detail={k:{"s":v["s"],"p":v["p"]} for k,v in days.items() if v.get("p") is not None}
    return {"version":2,"days":detail,"catalog":catalog,"hours":[]} if detail else None


def _pub_load_market(today):
    doc=_pub_stored("market",today)
    if isinstance(doc,dict) and doc.get("date")==today and doc.get("version")==1 and doc.get("items"):
        return today
    return paper_push._load_market(today)
def _pub_load_sales(today):
    issue=date.fromisoformat(today)
    prev=(issue-timedelta(days=1)).isoformat()
    doc=_pub_stored("fabi-day",prev)
    if doc is not None:
        try:
            if _pub_validate("fabi-day",doc,issue)==prev:
                return prev
        except (ValueError,TypeError,KeyError,AttributeError):
            pass
    return paper_push._load_sales(today)

def _pub_register_push(app, clock, csrf):
    @app.get('/api/insight/push-config')
    def paper_push_config():
        store, key = paper_push._store()
        if not store:
            return jsonify(enabled=False)
        try:
            return jsonify(enabled=True, public_key=paper_push.public_key(key), csrf=session.get('csrf'))
        except (ValueError, TypeError):
            return jsonify(enabled=False)

    @app.route('/api/insight/push-subscription', methods=['POST','DELETE'])
    def paper_push_subscription():
        if not csrf():
            return jsonify(error='Hãy tải lại ứng dụng.'), 403
        if request.content_length is None or request.content_length > 4500:
            return jsonify(error='Dữ liệu thiết bị không hợp lệ.'), 400
        store, _ = paper_push._store()
        if not store:
            return jsonify(error='Thông báo chưa bật được.'), 503
        data = request.get_json(silent=True)
        try:
            if request.method == 'DELETE':
                ep = paper_push.endpoint(data.get('endpoint') if isinstance(data, dict) else None)
                store.hdel(paper_push.SUBS, hashlib.sha256(ep.encode()).hexdigest())
                return jsonify(ok=True)
            sub = paper_push.validate_sub(data)
            sub_id = hashlib.sha256(sub['endpoint'].encode()).hexdigest()
            now = clock().astimezone(paper_push.HANOI)
            today = paper_push._stamp(now)
            previous = (now.date() - timedelta(days=1)).isoformat()
            previous_raw = store.hget(paper_push.SUBS, sub_id)
            if not previous_raw and store.hlen(paper_push.SUBS) >= 12:
                return jsonify(error='Đã đủ thiết bị bật thông báo.'), 429
            prev = json.loads(previous_raw) if previous_raw else {}
            versions = prev.get('when_from', {})
            from_paper = versions.get('paper', today)
            from_sales = versions.get('sales', previous)
            # The first device enrollment does not send already published issues.
            # Snapshot the actually available daily versions rather than infer by hour.
            old_market = not previous_raw and _pub_load_market(today) == today
            old_sales = not previous_raw and _pub_load_sales(today) == previous
            if old_market:
                from_paper = (now.date() + timedelta(days=1)).isoformat()
            if old_sales:
                from_sales = today
            store.hset(paper_push.SUBS, sub_id, json.dumps({
                'sub':sub, 'enrolled':today, 'when_from':{'paper':from_paper,'sales':from_sales},
                'release_baseline':prev.get('release_baseline') if prev.get('update_ready') else paper_push._load_release(),
                'update_ready':bool(prev.get('update_ready') or data.get('update_ready') is True)
            }))
            return jsonify(ok=True)
        except (TypeError,ValueError):
            return jsonify(error='Trình duyệt này chưa đăng ký được.'),400
        except RedisError:
            return jsonify(error='Chưa lưu được thiết bị. Thử lại sau.'),503

    @app.post('/api/insight/push-check')
    def paper_push_check():
        # Any requester may ask to check the fixed publishing state. No notifications
        # are emitted absent a fresh trusted issue, and no input is ever used.
        if request.headers.get('X-Gau-Paper-Check') != '1' or request.content_length not in (None, 0):
            return '', 400
        store, key = paper_push._store()
        if not store:
            return '', 503
        try:
            if not store.set(paper_push.P+'check:'+(paper_push._load_release() or 'legacy'), '1', nx=True, ex=45):
                return '', 204
            subs = store.hgetall(paper_push.SUBS)
            if subs:
                today = paper_push._stamp(clock().astimezone(paper_push.HANOI))
                # Separate checks and delivery markers, so a market failure can't swallow FABi.
                paper_push._IdempotentPush(store, key).do(today, {'paper':_pub_load_market(today), 'sales':_pub_load_sales(today), 'update':paper_push._load_release()}, subs)
            return '', 204
        except RedisError:
            return '', 503


_daily_lock=threading.Lock()
_daily_cache={"report":None,"checked":0,"error":None,"busy":False}
_daily_ready=threading.Event()
_daily_ready.set()
_REPORT_BRANCH = "insight-daily-data"
_REPO = "longngo-2/Dalgom-Marketing-team"
_archive = {}
_archive_checked = 0
_archive_commits = set()

def _compact_report(report):
    report=clean_issue(report)
    datetime.strptime(report["date"], "%Y-%m-%d")
    if report.get("version") != 1 or not isinstance(report.get("items"), list):
        raise ValueError("Invalid daily brief")
    fields = ("brand", "market", "segment", "kind", "title", "region", "category",
              "signal", "why", "short_action", "action", "recipe", "pros", "cons",
              "status", "period", "poster", "sources", "image", "editorial")
    root_fields = ("date", "title", "summary", "coverage", "changes", "overlaps", "plan",
                   "behavior", "gaps", "note", "commentary_metrics", "public_page", "editorial_desk")
    return {
        **{k: report[k] for k in root_fields if k in report},
        "articles_vi": validated_articles(report),
        "items": [{k: row[k] for k in fields if k in row}
                  for row in report["items"][:40] if isinstance(row, dict)]
    }


@app.get("/api/insight/sales")
def insight_sales():
    # Aggregate snapshot only. Never include it in the public brief or model input.
    import zlib
    raw = os.environ.get("INSIGHT_SALES_V1")
    if not raw:
        return jsonify(error="Chưa có báo cáo bán hàng."), 404
    try:
        report = json.loads(zlib.decompress(base64.b64decode(raw, validate=True)))
        if report.get("version") != 1 or sum(row[3] for row in report["products"]) != report["total"][0]:
            raise ValueError()
    except (TypeError, ValueError, KeyError, IndexError, AttributeError, zlib.error):
        return jsonify(error="Số liệu chưa khớp. Hãy kiểm tra lại hai báo cáo bán hàng."), 503
    return jsonify(report)


try:
    with open(os.path.join(os.path.dirname(__file__), "insight_daily.json"), encoding="utf-8") as f:
        seed = report_copy(json.load(f))
    previous_reports = seed.pop("archive", [])
    seed["articles_vi"] = validated_articles(seed)
    _compact_report(seed)
    _daily_cache["report"] = seed
    for previous_report in previous_reports:
        entry = _compact_report(previous_report)
        _archive[entry["date"]] = entry
except (OSError, TypeError, ValueError, KeyError):
    app.logger.warning("Insight daily fallback unavailable")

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
                entry = _compact_report(report_copy(raw.json()))
                pending.setdefault(entry["date"], entry)
            visited.add(sha)
            if len(pending) >= 30:
                break
        endpoint = None if reached_known else response.links.get("next", {}).get("url")
        params = None
    with _daily_lock:
        for d, entry in pending.items():
            _archive.setdefault(d, entry)
        for day in sorted(_archive, reverse=True)[30:]:
            del _archive[day]
        _archive_commits.update(visited)
    _archive_checked = time.monotonic()

def _pull_daily():
    try:
        published=_pub_stored_list("market")
        if published:
            fresh=sorted(published,reverse=True)
            with _daily_lock:
                for d in fresh[:30]:
                    candidate=clean_issue(report_copy(published[d]))
                    candidate["articles_vi"]=validated_articles(candidate)
                    entry=_compact_report(candidate)
                    if not _daily_cache["report"] or d >= _daily_cache["report"]["date"]:
                        old=_daily_cache["report"]
                        if old and old["date"] < d:
                            _archive[old["date"]]=_compact_report(old)
                        _daily_cache["report"]=candidate
                    else:
                        _archive[d]=entry
                _daily_cache["error"]=None
            _daily_ready.set()
        url="https://raw.githubusercontent.com/longngo-2/Dalgom-Marketing-team/insight-daily-data/insight_daily.json"
        with requests.get(url,timeout=(4,8),stream=True,headers={"Cache-Control":"no-cache"}) as res:
            res.raise_for_status()
            data=bytearray()
            for chunk in res.iter_content(16384):
                data.extend(chunk)
                if len(data)>250000: raise ValueError("report too large")
        report=clean_issue(report_copy(json.loads(data)))
        if report.get("version")!=1 or not isinstance(report.get("items"),list) or len(report["items"])>40 or not isinstance(report.get("date"),str): raise ValueError("invalid report")
        datetime.strptime(report["date"],"%Y-%m-%d")
        report["articles_vi"]=validated_articles(report)
        with _daily_lock:
            old=_daily_cache["report"]
            if (not old or report["date"] >= old["date"]) and report["date"] not in published:
                if old and report["date"] > old["date"]:
                    _archive[old["date"]] = _compact_report(old)
                _daily_cache["report"] = report
            _daily_cache["error"]=None
        with _daily_lock:
            _daily_cache["checked"] = time.monotonic()
        _daily_ready.set()
        try:
            _refresh_archive()
        except (requests.RequestException, KeyError, ValueError, TypeError):
            app.logger.warning("Daily brief archive refresh deferred")
    except Exception:
        # A verified application publication is sufficient even if legacy GitHub is unavailable.
        if not locals().get("published"):
            with _daily_lock: _daily_cache["error"]="Chưa kết nối được nguồn bản tin. Đang giữ bản tin gần nhất."
    finally:
        with _daily_lock: _daily_cache["checked"]=time.monotonic();_daily_cache["busy"]=False
        _daily_ready.set()

_paper_extra_lock=threading.Lock()
_paper_extra_checked=None


@app.post("/api/insight/paper-extra")
def paper_extra():
    # User-initiated, no paid AI, no request-selected fetch targets, and no scheduled data writes.
    global _paper_extra_checked
    from paper_updates import build, HANOI
    if not valid_csrf():
        return jsonify(error="Phiên đăng nhập không hợp lệ. Hãy tải lại web."), 403
    body=request.get_json(silent=True) or {}
    candidates=body.get("seen",[]) if isinstance(body,dict) else []
    extra_urls=[v for v in candidates[:80] if isinstance(v,str) and len(v)<=700] if isinstance(candidates,list) else []
    if not _paper_extra_lock.acquire(blocking=False):
        return jsonify(error="Đang có một lượt quét. Đợi lượt đó xong rồi thử lại."), 429
    try:
        now_mono=time.monotonic()
        if _paper_extra_checked is not None and now_mono-_paper_extra_checked<75:
            return jsonify(error="Vừa quét xong. Đợi khoảng một phút rồi hãy bấm lại."), 429
        _paper_extra_checked=now_mono
        with _daily_lock:
            official=_daily_cache.get("report") or {}
        published_urls=[src.get("url") for item in official.get("items",[]) if isinstance(item,dict)
          for src in item.get("sources",[]) if isinstance(src,dict) and isinstance(src.get("url"),str)]
        now=datetime.now(HANOI)
        scan={}
        result=build(now,[*published_urls,*extra_urls],diagnostics=scan)
        return jsonify(report=result,checked_at=now.isoformat(timespec='seconds'),source_checks=scan)
    finally:
        _paper_extra_lock.release()


def _editorial_snapshots():
    """Owner-only issue snapshots; metadata is returned behind the app login."""
    import json
    from datetime import date
    out = {}
    for key, raw in os.environ.items():
        if (key != "FABI_PAPER_INTRADAY_V1" and not key.startswith("FABI_EDITORIAL_")) or len(raw) > 24_000:
            continue
        try:
            row = json.loads(raw)
            day = date.fromisoformat(row["date"]).isoformat()
            title = row["editorial"]["title"]
            if (day == row["date"] and isinstance(title, str) and 0 < len(title) <= 200
                    and (key == "FABI_PAPER_INTRADAY_V1" or key == "FABI_EDITORIAL_" + day.replace("-", ""))):
                if day not in out or key != "FABI_PAPER_INTRADAY_V1":
                    out[day] = row
        except (ValueError, TypeError, KeyError, AttributeError):
            continue
    return out


def _weekly_editorial(day):
    """Private, reconciled weekly edition; only read from server configuration."""
    from datetime import date
    try:
        end = date.fromisoformat(day)
        if end.weekday() != 6 or end.isoformat() != day:
            return None
        saved = _pub_stored("fabi-week",day)
        raw = json.dumps(saved,ensure_ascii=False) if saved is not None else os.environ.get("FABI_WEEKLY_" + day.replace("-", ""), "")
        if not raw or len(raw) > 22000:
            return None
        obj = json.loads(raw)
        if obj.get("end") != day or not isinstance(obj.get("title"), str) or not (0 < len(obj["title"]) <= 150):
            return None
        for side in ("current", "reference"):
            val = obj[side]
            if not all(type(val.get(k)) is int and val[k] > 0 for k in ("net", "orders", "qty")):
                return None
        sections = obj["sections"]
        if not 1 <= len(sections) <= 8 or not all(
            isinstance(x, list) and len(x) == 2 and all(isinstance(t, str) and 0 < len(t) <= 1400 for t in x)
            for x in sections
        ):
            return None
        return obj
    except (AttributeError, KeyError, TypeError, ValueError):
        return None


def _revenue_editions(today):
    from datetime import date
    editions = {}
    try:
        days, _ = _pub_records(fabi_reports.load(), today)
        for day, record in days.items():
            if record.get("p") is not None:
                editions[day] = dict(date=day, title="Báo cáo doanh thu đã chốt", editorial=False)
        # Publish the closed-week entry as soon as we have a full current
        # week of A01, independent of market news and reference-week B04.
        # If a daily import is late, still show the newest week with its gap.
        last_sunday=today-timedelta(days=today.weekday()+1)
        sunday=last_sunday.isoformat()
        if any((last_sunday-timedelta(days=i)).isoformat() in days for i in range(7)):
            editions.setdefault(sunday,dict(date=sunday,title="Báo cáo doanh thu đã chốt",editorial=False))["weekly"]=True
        for date_key in list(editions):
            day = date.fromisoformat(date_key)
            if day.weekday() == 6 and all((day - timedelta(days=i)).isoformat() in days for i in range(7)):
                editions[date_key]["weekly"] = True
    except (ValueError, TypeError):
        pass
    for day, row in _editorial_snapshots().items():
        if day <= today.isoformat():
            editions[day] = dict(editions.get(day, {}), date=day, title=row["editorial"]["title"], editorial=True)
    for day in list(editions):
        if day < today.isoformat() and _weekly_editorial(day):
            editions[day]["weekly"] = True
    return [editions[day] for day in sorted(editions, reverse=True)]


@app.route("/api/insight/daily")
def insight_daily():
    manual = request.args.get("refresh") == "1"
    with _daily_lock:
        if not _daily_cache["busy"] and (not _daily_cache["checked"] or time.monotonic()-_daily_cache["checked"]>(15 if manual else 120)):
            _daily_cache["busy"]=True
            _daily_ready.clear()
            threading.Thread(target=_pull_daily,daemon=True).start()
    if manual:
        # Manual gestures wait briefly for the new issue instead of returning a stale index.
        # No lock held while waiting; concurrent readers share the same fetch.
        _daily_ready.wait(timeout=6)
    revenue_editions=_revenue_editions(datetime.now(timezone(timedelta(hours=7))).date())
    with _daily_lock:
        now=datetime.now(timezone(timedelta(hours=7)))
        expected=(now if now.hour>=9 else now-timedelta(days=1)).date().isoformat()
        report=clean_issue(_daily_cache["report"]) if _daily_cache["report"] else None
        if request.args.get("dates") == "1":
            dates = set(_archive)
            if report:
                dates.add(report["date"])
            return jsonify(dates=sorted(dates, reverse=True)[:30], revenue_editions=revenue_editions)
        if request.args.get("latest")=="1":
            return jsonify(report=report,expected=expected,stale=not report or report["date"]<expected,checking=_daily_cache["busy"],error=_daily_cache["error"])
        history = dict(_archive)
        if report:
            history[report["date"]] = _compact_report(report)
        return jsonify(history=[history[d] for d in sorted(history, reverse=True)[:30]],revenue_editions=revenue_editions,report=report,expected=expected,stale=not report or report["date"]<expected,checking=_daily_cache["busy"],error=_daily_cache["error"])


# Fresh, on-demand promotion discovery. No paid search or generation API.
# Only publicly indexed news headlines are evidence; never claim social posts were read.
import concurrent.futures
from insight import get_feed as _market_feed, REGIONS as _market_regions, norm as _market_norm
_promotion_lock=threading.Lock()
_promotion_cache={}
# Named competitor discovery: fixed public sources, no arbitrary URL fetching.
from html.parser import HTMLParser
_COMPETITORS=[
    ('Phê La',('phe la','phela'),[('https://phela.vn/','Website chính thức'),('https://www.kimphu.com.vn/blogs/uong-gi-o-phe-la','Bài tổng hợp menu bên thứ ba')]),
    ('MONO Coffee Lab',('mono coffee lab','monolab','mono lab','monocoffeelab'),[('https://mia.vn/cam-nang-du-lich/mono-coffee-lab-ha-noi-21710','Bài giới thiệu bên thứ ba')]),
    ('SOLUS brew & tea',('solus',),[('https://solushanoi.vn/menu/','Menu chính thức'),('https://solushanoi.vn/','Website chính thức')]),
    ('The Running Bean',('running bean',),[('https://food.be.com.vn/ha-noi/the-running-bean-coffee-brunch-ngo-thi-nham-128065','Menu trên beFood')]),
]
_KOREAN_COMPETITORS=[
    ('Mega MGC Coffee',('mega mgc coffee','mega coffee','mega mgc','메가mgc커피','메가커피'),[('https://www.mega-mgccoffee.com/','Trang chủ / món nổi bật chính thức'),('https://www.mega-mgccoffee.com/menu/','Menu chính thức'),('https://www.mega-mgccoffee.com/bbs/?bbs_category=7&bbs_detail_category=&bbs_page=1','Tin chính thức có ngày'),('https://pf.kakao.com/_xePkJb','KakaoTalk chính thức')]),
    ('Compose Coffee',('compose coffee','compose','컴포즈커피'),[('https://composecoffee.com/','Website chính thức')]),
    ("Paik’s Coffee",('paik','paiks coffee','빽다방'),[('https://paikdabang.com/menu/','Menu chính thức'),('https://paikdabang.com/','Trang chủ chính thức')]),
    ('EDIYA Coffee',('ediya','이디야커피','이디야'),[('https://www.ediya.com/','Trang chủ / tin chính thức'),('https://www.ediya.com/contents/drink.html','Menu đồ uống chính thức')]),
    ('The Venti',('the venti','theventi','더벤티'),[('https://www.theventi.co.kr/','Website chính thức')]),
    ('Mammoth Coffee',('mammoth','매머드커피','매머드'),[('https://mmthcoffee.com/','Trang chủ / món mới chính thức'),('https://mmthcoffee.com/sub/menu/list_coffee_sub.php?menuType=N','Menu mới chính thức')]),
    ('A Twosome Place',('twosome','투썸플레이스','투썸'),[('https://www.twosome.co.kr/','Website chính thức'),('https://d-mcdn.twosome.co.kr/mn/menuInfoList.do','Menu chính thức')]),
]
_LOCAL_COMPETITORS=list(_COMPETITORS)
_COMPETITORS+=_KOREAN_COMPETITORS
_KOREAN_NAMES={x[0] for x in _KOREAN_COMPETITORS}
_KOREAN_MARKERS=('han quoc','korea','korean','xứ han','xu han','한국','chuoi han')
_competitor_lock=threading.Lock()
_competitor_cache={}
class _PublicText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.skip=0;self.parts=[]
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style','noscript','svg','template'):self.skip+=1
        if not self.skip and tag in ('h1','h2','h3','h4','p','li','section','article','div','br','tr'):self.parts.append('\n')
    def handle_endtag(self,tag):
        if tag in ('script','style','noscript','svg','template'):
            self.skip=max(0,self.skip-1)
        if not self.skip and tag in ('h1','h2','h3','h4','p','li','section','article','div','tr'):self.parts.append('\n')
    def handle_data(self,data):
        if not self.skip:self.parts.append(data+' ')
def _read_competitor_page(url,label):
    # Fixed allowlist above; do not follow redirects to unknown hosts.
    with requests.get(url,timeout=(4,8),stream=True,allow_redirects=False,headers={'User-Agent':'DalgomInsight/1.0 public menu reader','Accept':'text/html'}) as res:
        res.raise_for_status()
        if res.status_code!=200:raise ValueError('redirect or unexpected status')
        raw=bytearray()
        for chunk in res.iter_content(16384):
            raw.extend(chunk)
            if len(raw)>2000000:raise ValueError('page too large')
        parser=_PublicText();parser.feed(raw.decode('utf-8',errors='replace'))
    lines=[' '.join(x.split()) for x in ''.join(parser.parts).splitlines()]
    lines=[x for x in lines if x]
    if len(' '.join(lines))<120 or any(x in _market_norm(' '.join(lines[:8])) for x in ('access denied','verify you are human','prove that you are human','just a moment','captcha','자동등록방지','보안절차')):raise ValueError('no accessible text')
    return {'url':url,'label':label,'lines':lines[:2500]}
def _competitor_names(q):
    n=_market_norm(q)
    chosen=[c for c in _COMPETITORS if any(a in n for a in c[1])]
    korean=any(a in n for a in _KOREAN_MARKERS)
    expand=any(a in n for a in ('cac hang','hang khac','thuong hieu khac','tuong tu','cac chuoi','nhu mega','kham pha','tu tim'))
    if korean and (not chosen or expand):return _KOREAN_COMPETITORS
    if chosen:return chosen
    if any(a in n for a in ('doi thu','thuong hieu dang theo doi','cac hang','cac quan tuong tu','bao cao thi truong','thi truong')):return _LOCAL_COMPETITORS
    return []
def _competitor_intent(q):
    n=_market_norm(q)
    if any(a in n for a in ('viet caption','viet content','soan bai','kich ban','tao poster','chinh anh')):return False
    chosen=_competitor_names(q)
    if not any(a in n for c in _COMPETITORS for a in c[1]) and not any(a in n for a in ('doi thu','thuong hieu dang theo doi','cac hang','cac quan tuong tu')+_KOREAN_MARKERS):return False
    return bool(chosen and (any(a in n for a in ('tim hieu','nghien cuu','phan tich','so sanh','theo doi','doi thu','promote','quang ba','mon moi','dang day','menu','gia ban','chien dich','bao cao','thi truong','kham pha','hang khac','tu tim','noi tieng','xu huong')) or any(a in n for c in _COMPETITORS for a in c[1])))
# A source-matched glossary, not a static report: entries appear only if
# the current official page actually contains the product name.
_MEGA_GLOSSARY=[
    ('Deep Chocolate Cherry Frappe','딥 초코 체리 프라페','Chocolate đậm kết hợp cherry; hướng dessert drink.','Thử chocolate cherry theo mùa, kiểm tra độ ngọt.'),
    ('Chewy Mochi Milk Tea','쫀득 모찌 밀크티','Trà sữa với hạt mochi dẻo; tạo điểm nhấn kết cấu.','Thử topping mochi ở quy mô nhỏ.'),
    ('Green Plum Quince Tea','매실 모과차','Trà mơ xanh và mộc qua; hướng trái cây thanh nhẹ.','Thử phối trà với mơ hoặc trái cây chua thơm.'),
    ('Low-Sugar Golden Apple Black Tea','저당 골든애플 블랙티','Trà đen táo ít đường; hướng đồ uống thanh nhẹ.','Thử một món trà trái cây ít ngọt.'),
    ('House Milk Latte','하우스밀크 라떼','Latte dùng phối trộn sữa riêng của hãng.','Thử nâng cấp công thức sữa cho latte hiện có.'),
    ('Caffeine-Free Orzo Latte','무카페인 오르조라떼','Latte từ orzo không caffeine.','Cân nhắc nhu cầu đồ uống không caffeine trước khi nhập nguyên liệu.'),
]
def _mega_products(pages):
    products=[];campaigns=[]
    for page in pages:
        if page['url']!='https://www.mega-mgccoffee.com/':continue
        text=' '.join(page['lines'])
        for en,ko,desc,action in _MEGA_GLOSSARY:
            if en.lower() in text.lower() or ko in text:
                products.append({'name':en,'original':ko,'description':desc,'action':action,'source':page['url']})
    for page in pages:
        if 'bbs_category=7' not in page['url']:continue
        for i,line in enumerate(page['lines']):
            if '94종' not in line or '부활' not in line or '투표' not in line:continue
            chunk=' '.join(page['lines'][max(0,i-1):i+6])
            dates=re.findall(r'20\d{2}-\d{2}-\d{2}',chunk)
            if not dates:continue
            try:
                age=(datetime.now(timezone(timedelta(hours=7))).date()-datetime.strptime(dates[0],'%Y-%m-%d').date()).days
                if not 0<=age<=30:continue
            except ValueError:continue
            campaigns.append({'date':dates[0],'name':'Bình chọn đưa 94 món từng ngừng bán trở lại','action':'Cho khách bình chọn món cũ muốn dalgom coffee đưa trở lại; chỉ chốt món sau khi kiểm tra nhu cầu và chi phí.','source':page['url']})
            break
    return products,campaigns

def _competitor_scan_one(c):
    name,aliases,pages=c
    with _competitor_lock:
        old=_competitor_cache.get(name)
        if old and time.monotonic()-old[0]<600:return old[1]
    result={'name':name,'pages':[],'news':[],'errors':[]}
    korean=name in _KOREAN_NAMES
    region=_market_regions[1] if korean else _market_regions[0]
    searchname=aliases[-1] if korean else ('MONO Coffee Lab' if name.startswith('MONO') else 'SOLUS' if name.startswith('SOLUS') else name)
    queries=['"'+searchname+'" 신메뉴 출시','"'+searchname+'" 시즌 메뉴 이벤트 프로모션'] if korean else ['"'+searchname+'" món mới ra mắt','"'+searchname+'" menu ưu đãi']
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        tasks={pool.submit(_read_competitor_page,u,l):('page',l) for u,l in pages}
        for query in queries:tasks[pool.submit(_market_feed,region,query)]=('news','Tin công khai 30 ngày')
        for job in concurrent.futures.as_completed(tasks):
            kind,label=tasks[job]
            try:
                value=job.result()
                if kind=='page':result['pages'].append(value)
                else:result['news'].extend(x for x in value if any(a in _market_norm(x['title']) for a in aliases))
            except Exception:result['errors'].append(label)
    result['news']=sorted({x['id']:x for x in result['news']}.values(),key=lambda x:x['published'],reverse=True)[:8]
    # Extract explicit new-season sections and price evidence; no claim that a listing is a promotion.
    evidence=[]
    for page in result['pages']:
        lines=page['lines'];picked=[]
        for i,line in enumerate(lines):
            n=_market_norm(line)
            if any(x in n for x in ('mon moi mua lanh','mon moi','new drink','seasonal','signature theo mua','menu moi','thuc don moi','ra mat','khuyen mai','uu dai','신메뉴','신제품','겨울시즌','겨울 시즌','출시','프로모션','이벤트','한정','단종','부활 투표')) or n=='new':
                if len(line)>260:continue
                excerpt=' · '.join(lines[max(0,i-1):i+5])[:420]
                if excerpt not in picked:picked.append(excerpt)
            if len(picked)>=6:break
        if not picked:
            for i,line in enumerate(lines):
                n=_market_norm(line)
                if len(line)<110 and any(x in n for x in ('matcha','cold brew','tra sua','ca phe kem','espresso','croffle','signature','tra trai cay','라떼','프라페','밀크티','스무디','말차','아메리카노','모찌','디저트','샌드위치')):
                    excerpt=' · '.join(lines[i:i+3])[:280]
                    if excerpt not in picked:picked.append(excerpt)
                if len(picked)>=4:break
        if picked:evidence.append({'label':page['label'],'url':page['url'],'excerpts':picked})
    if name=='Mega MGC Coffee':
        result['products'],result['campaigns']=_mega_products(result['pages'])
    result['evidence']=evidence
    result['checked']=datetime.now(timezone(timedelta(hours=7))).strftime('%d/%m/%Y %H:%M')
    # Store extracted text only in short-lived worker memory; no cookies or private pages.
    result.pop('pages',None)
    with _competitor_lock:_competitor_cache[name]=(time.monotonic(),result)
    return result
def _competitor_research(q, synthesize=True):
    chosen=_competitor_names(q)
    started=time.monotonic()
    korean=any(c[0] in _KOREAN_NAMES for c in chosen)
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        jobs=[pool.submit(_competitor_scan_one,c) for c in chosen]
        discovery=pool.submit(_market_feed,_market_regions[1],'한국 커피 프랜차이즈 카페 신메뉴 겨울 음료 디저트 출시') if korean else None
        results=[j.result() for j in jobs]
        try: discovered=discovery.result() if discovery else []
        except Exception:discovered=[]
    known=[a for c in chosen for a in c[1]]
    extra=[x for x in discovered if not any(a in _market_norm(x['title']) for a in known)][:5]
    pages=[]
    for row in results:
        if row['name'] in _KOREAN_NAMES and not row.get('products'):
            for item in row['evidence']:
                pages.append(dict(region='kr',title='Trích trang',url=item['url'],excerpt=' '.join(item['excerpts'][:4])))
    news=[x for row in results for x in row['news'][:4]]+extra
    translated={x['url']:x for x in localize(pages+news,agent_generate)}
    def append_news(item):
        article=translated[item['url']]
        if article['title']:
            lines.append('• '+article['title']+' ('+article['published'][:10]+').')
            if article['summary']:lines.append('Đoạn trích · '+article['summary'])
            refs.append({'title':article['title'],'url':article['url']})
    lines=['GẤU INSIGHT · THEO DÕI THƯƠNG HIỆU' ,'Đọc nguồn công khai theo yêu cầu (cache tối đa 10 phút). Phân biệt menu hiện có và chiến dịch mới.']
    refs=[]
    for row in results:
        lines.append('\n'+row['name']+' · kiểm tra '+row['checked'])
        if row.get('products'):
            lines.append('Món được giới thiệu trên trang chủ chính thức (không phải xếp hạng doanh số):')
            for p in row['products']:
                lines.append('• '+p['description'])
            lines.append('Nhận định: '+('tập trung vào trải nghiệm dessert và topping, đồng thời có lựa chọn trà trái cây và ít đường.' if len(row['products'])>=4 else 'nhóm món trên là tín hiệu sản phẩm từ trang chủ, cần thêm dữ liệu để đánh giá xu hướng.'))
            lines.append('Áp dụng cho dalgom coffee:')
            for p in row['products'][:3]:lines.append('• '+p['action'])
            refs.append({'title':'Mega MGC Coffee — món nổi bật trên trang chủ','url':row['products'][0]['source']})
        for event in row.get('campaigns',[]):
            lines.append('Chiến dịch '+event['date']+': '+event['name']+'. '+event['action'])
            refs.append({'title':event['name'],'url':event['source']})
        if row['evidence'] and not row.get('products'):
            for item in row['evidence']:
                if row['name'] in _KOREAN_NAMES:
                    page=translated[item['url']]
                    if not page['title']:continue
                    lines.append(item['label']+' · '+page['title'])
                    if page['summary']:lines.append('Đoạn trích · '+page['summary'])
                else:
                    lines.append(item['label']+' · Nội dung hiển thị')
                    for excerpt in item['excerpts'][:5]:
                        if not SCRIPT.search(excerpt):lines.append('• '+excerpt)
                refs.append({'title':item['label'],'url':item['url']})
        elif not row.get('products'):lines.append('Chưa đọc được menu hoặc nội dung sản phẩm đủ rõ.')
        if row['news']:
            if any(translated[x['url']]['title'] for x in row['news'][:4]):lines.append('Tin có tên thương hiệu trong 30 ngày gần nhất')
            for item in row['news'][:4]:append_news(item)
        else:lines.append('Chưa tìm được tin gần đây khớp tên thương hiệu.')
        if row['errors']:lines.append('Nguồn chưa đọc được: '+', '.join(row['errors'])+'.')
    if korean:
        lines.append('\nKhám phá thêm thị trường Hàn Quốc (không giới hạn hãng theo dõi):')
        if not any(translated[x['url']]['title'] for x in extra):lines.append('Chưa có tin tiếng Việt mới ngoài nhóm hãng đã theo dõi.')
        for x in extra:append_news(x)
    if any(not x['title'] for x in translated.values()):
        lines.append('Đã ẩn các tiêu đề và đoạn trích chưa dịch được. Xem thêm bài đã đọc ở mục Báo quốc tế.')
    lines.append('\nGợi ý cho dalgom coffee: đối chiếu món có nhãn mới hoặc theo mùa với nguyên liệu đang có; thử 1–2 biến thể trước khi triển khai rộng. Chưa đủ bằng chứng để khẳng định doanh số hay món đang viral. Chưa đọc bài đăng Facebook/TikTok trực tiếp.')
    raw='\n'.join(lines)
    # Optional synthesis uses the existing free text provider; failure returns real extracted evidence.
    try:
        if korean or not synthesize or (len(results)==1 and results[0].get('products')) or time.monotonic()-started>16:raise RuntimeError('Use direct verified structured report')
        brief={'date':datetime.now(timezone(timedelta(hours=7))).date().isoformat(),'source_type':'live public pages and indexed news','competitors':results,'discovery':discovered[:6]}
        prompt='Tổng hợp báo cáo đối thủ từ dữ liệu vừa truy xuất. '+q+' . Trả lời theo từng hãng: món được đánh dấu mới, món chỉ có trong menu, tin chiến dịch có ngày, giá nếu nguồn nêu rõ, bài học cụ thể cho dalgom coffee. Không gọi một món là đang promote nếu chỉ có tên trong menu. Trình bày tên món và tin bằng tiếng Việt. Tóm tắt các hãng mới xuất hiện trong mục khám phá nếu có. Không bịa dữ liệu, không liệt kê đường link trong nội dung chính.'
        answer=agent_generate('insight',prompt,raw[:10000],[], 'competitor-profiling',None,brief)
        if answer and answer.strip() and not SCRIPT.search(answer):raw=answer+'\n\nPhạm vi: nguồn công khai vừa truy xuất; chưa đọc trực tiếp Facebook/TikTok. '+('; '.join(r['name']+': '+', '.join(r['errors']) for r in results if r['errors']) or 'Không ghi nhận lỗi truy xuất.')
    except Exception:
        pass
    return {'answer':raw,'model':'competitor_public_research','sources':refs[:30],'remaining':max(0,30-agent_status()['used'])}

# Social listening: read-only official provider APIs. No paid fallback, no
# private posts, no browser login cookies, and no invented engagement counts.
_social_lock=threading.Lock()
_social_cache={}
def _social_token(name):
    return os.environ.get(name,'').strip()
def _social_count(x):
    return x if isinstance(x,int) and not isinstance(x,bool) and x>=0 else None
def _social_graph(path,params,token):
    with requests.get('https://graph.facebook.com/v27.0/'+path,params=params,headers={'Authorization':'Bearer '+token},timeout=(4,10),allow_redirects=False) as res:
        d=res.json()
        if res.status_code!=200 or 'error' in d:
            err=d.get('error',{})
            raise ValueError('Meta HTTP '+str(res.status_code)+' / mã '+str(err.get('code','?'))[:12])
        return d
def _fb_social_one(brand):
    name,aliases,_=brand
    token=_social_token('FACEBOOK_PUBLIC_CONTENT_TOKEN') or _social_token('FACEBOOK_PAGE_ACCESS_TOKEN')
    if not token:return {'brand':name,'state':'missing_token','posts':[],'error':'Chưa có token Meta.'}
    try:
        # Optional verified IDs supplied by owner, otherwise exact name search.
        mapping=json.loads(_social_token('FACEBOOK_COMPETITOR_PAGE_IDS') or '{}')
        pid=str(mapping.get(name,'')) if isinstance(mapping,dict) else ''
        if not pid.isdigit():
            candidates=_social_graph('pages/search',{'q':name,'fields':'id,name','limit':15},token).get('data',[])
            exact=[x for x in candidates if _market_norm(str(x.get('name',''))).strip() in {_market_norm(name),*aliases} and str(x.get('id','')).isdigit()]
            if len(exact)!=1:return {'brand':name,'state':'identity_unverified','posts':[],'error':'Chưa xác định duy nhất Page chính thức; cần ID đã xác minh.'}
            pid=str(exact[0]['id'])
        meta=_social_graph(pid,{'fields':'id,name,fan_count'},token)
        since=int((datetime.now(timezone.utc)-timedelta(days=30)).timestamp())
        fields='id,message,created_time,permalink_url,reactions.limit(0).summary(true),comments.limit(0).summary(true),shares'
        try:
            data=_social_graph(pid+'/published_posts',{'fields':fields,'limit':30,'since':since},token)
        except ValueError:
            data=_social_graph(pid+'/published_posts',{'fields':'id,message,created_time,permalink_url','limit':30,'since':since},token)
        posts=[]
        for p in data.get('data',[]):
            if not isinstance(p,dict):continue
            try:
                created=datetime.fromisoformat(str(p.get('created_time','')).replace('Z','+00:00'))
                if created.tzinfo is None or created.timestamp()<since:continue
            except (ValueError,TypeError):continue
            likes=_social_count(p.get('reactions',{}).get('summary',{}).get('total_count'))
            comments=_social_count(p.get('comments',{}).get('summary',{}).get('total_count'))
            shares=_social_count(p.get('shares',{}).get('count'))
            total=likes+comments+shares if None not in (likes,comments,shares) else None
            posts.append({'brand':name,'page':str(meta.get('name',name))[:100],'caption':str(p.get('message',''))[:650],'date':created.date().isoformat(),'url':str(p.get('permalink_url',''))[:500],'reactions':likes,'comments':comments,'shares':shares,'interactions':total,'followers':_social_count(meta.get('fan_count'))})
        return {'brand':name,'state':'read','posts':posts}
    except (requests.RequestException,ValueError,TypeError,AttributeError) as e:
        return {'brand':name,'state':'unavailable','posts':[],'error':str(e)[:90] if isinstance(e,ValueError) and str(e).startswith('Meta HTTP') else 'Không đọc được API Meta.'}
def _tt_business(path,params):
    token=_social_token('TIKTOK_BUSINESS_ACCESS_TOKEN')
    with requests.get('https://business-api.tiktok.com/open_api/v1.3/discovery/'+path+'/',params=params,headers={'Access-Token':token},timeout=(4,10),allow_redirects=False) as res:
        d=res.json()
        if res.status_code!=200 or d.get('code')!=0:raise ValueError('TikTok HTTP '+str(res.status_code)+' / mã '+str(d.get('code','?'))[:12])
        return d.get('data',{})
def _tt_embed(url):
    u=urlparse(url)
    if u.scheme!='https' or u.hostname not in ('www.tiktok.com','tiktok.com') or not re.fullmatch(r'/@[\w.-]+/video/\d+',u.path):return {}
    # Official oEmbed returns caption and author, not view/like totals.
    try:
        with requests.get('https://www.tiktok.com/oembed',params={'url':'https://www.tiktok.com'+u.path},timeout=(3,6),allow_redirects=False) as res:
            if res.status_code!=200:return {}
            d=res.json()
            return {'caption':str(d.get('title',''))[:650],'author':str(d.get('author_name',''))[:100]}
    except (requests.RequestException,ValueError):return {}
def _tt_social(country,brands):
    token=_social_token('TIKTOK_BUSINESS_ACCESS_TOKEN');aid=_social_token('TIKTOK_ADVERTISER_ID')
    if not token or not aid.isdigit():return {'state':'missing_credentials','videos':[],'error':'Cần quyền Discovery API và Advertiser ID.'}
    try:
        common={'advertiser_id':aid,'discovery_type':'HASHTAG','country_code':country,'date_range':'7DAY'}
        data=_tt_business('trending_list',dict(common,category_name='ALL'))
        tags=data.get('list',[])
        keywords=('coffee','cafe','café','matcha','latte','milktea','bubbletea','cafeteria','dessert','caphe','trasua','douong','quancafe','카페','커피','말차','디저트')+tuple(a for _,aliases,_ in brands for a in aliases)
        selected=[]
        for t in tags:
            if not isinstance(t,dict):continue
            name=str(t.get('hashtag_name',''));hid=str(t.get('hashtag_id',''))
            n=_market_norm(name).replace(' ','')
            if hid.isdigit() and any(_market_norm(k).replace(' ','') in n for k in keywords):
                countries=t.get('top_country_list')
                if isinstance(countries,list) and countries:
                    codes=[str(x.get('country_code','')) if isinstance(x,dict) else str(x) for x in countries]
                    if country not in codes:continue
                selected.append(hid)
        if not selected:return {'state':'read','videos':[],'error':'Không có hashtag F&B phù hợp trong danh sách thịnh hành API trả về.'}
        d=_tt_business('video_list',dict(common,hashtag_ids=json.dumps(selected[:5])))
        videos=[];seen=set()
        for g in d.get('list',[]):
            tag=str(g.get('hashtag_name',''))[:100]
            for rank,v in enumerate(g.get('top_video_list',[])[:20],1):
                vid=str(v.get('video_id',''));url=str(v.get('share_url',''))
                if not vid.isdigit() or vid in seen:continue
                seen.add(vid)
                videos.append({'id':vid,'url':url,'hashtag':tag,'rank':rank})
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            for v,meta in zip(videos[:12],pool.map(_tt_embed,[x['url'] for x in videos[:12]])):
                v.update(meta)
        return {'state':'read','videos':videos[:12]}
    except (requests.RequestException,ValueError,TypeError,AttributeError) as e:
        return {'state':'unavailable','videos':[],'error':str(e)[:90] if isinstance(e,ValueError) and str(e).startswith('TikTok HTTP') else 'Không đọc được Discovery API.'}
def _social_intent(q):
    n=_market_norm(q)
    if any(x in n for x in ('viet caption','viet content','soan bai','kich ban','tao poster')):return False
    return any(x in n for x in ('viral','tiktok','facebook','mang xa hoi','luot xem','tuong tac','trending')) and any(x in n for x in ('viral','trend','bai','video','doi thu','thi truong','mon','quan','ca phe','nghien cuu','kiem tra','ket noi'))
def _social_research(q):
    n=_market_norm(q);country='KR' if any(x in n for x in _KOREAN_MARKERS) else 'VN'
    brands=_competitor_names(q) or (_KOREAN_COMPETITORS if country=='KR' else _LOCAL_COMPETITORS)
    if any(b[0] in _KOREAN_NAMES for b in brands):country='KR'
    key=(country,tuple(b[0] for b in brands))
    with _social_lock:
        cache=_social_cache.get(key)
        if cache and time.monotonic()-cache[0]<300:return cache[1]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        jobs=[pool.submit(_fb_social_one,b) for b in brands[:7]]
        tj=pool.submit(_tt_social,country,brands)
        fb=[j.result() for j in jobs];tt=tj.result()
    rows=[p for b in fb for p in b['posts']]
    measured=sorted([p for p in rows if p['interactions'] is not None],key=lambda x:x['interactions'],reverse=True)
    lines=['GẤU INSIGHT · SOCIAL LISTENING','Kiểm tra '+datetime.now(timezone(timedelta(hours=7))).strftime('%d/%m/%Y %H:%M')+' · '+('Hàn Quốc' if country=='KR' else 'Việt Nam')+'. Facebook: bài 30 ngày; TikTok: bảng thịnh hành 7 ngày.']
    refs=[]
    lines.append('\nFACEBOOK · bài nổi bật trong mẫu đã đọc')
    for b in fb:lines.append(b['brand']+': '+(str(len(b['posts']))+' bài đã đọc' if b['state']=='read' else b.get('error','Không đọc được')))
    for p in measured[:8]:
        lines.append('\n'+p['page']+' · '+p['date']+' · '+str(p['interactions'])+' tương tác (reaction '+str(p['reactions'])+', bình luận '+str(p['comments'])+', chia sẻ '+str(p['shares'])+').\n'+(p['caption'] or 'Không có caption văn bản.'))
        if p['url']:refs.append({'title':p['page']+' · bài '+p['date'],'url':p['url'],'date':p['date']})
    if not measured:lines.append('Chưa đủ số liệu reaction, bình luận và chia sẻ để xếp hạng; không xác nhận bài nào viral.')
    for p in [x for x in rows if x['interactions'] is None][:4]:
        lines.append('Bài chưa đủ số liệu: '+p['page']+' · '+p['date']+' · '+p['caption'][:250])
        if p['url']:refs.append({'title':p['page']+' · '+p['date'],'url':p['url']})
    lines.append('\nTIKTOK · video thịnh hành theo hashtag (xếp hạng của nền tảng)')
    if tt.get('error'):lines.append(tt['error'])
    for v in tt['videos']:
        caption=v.get('caption','');author=v.get('author','')
        if not caption:continue
        lines.append('#'+v['hashtag']+' · hạng '+str(v['rank'])+' · '+(author or 'Tác giả chưa rõ')+'\n'+caption)
        refs.append({'title':(author or 'TikTok')+' · '+caption[:90],'url':v['url']})
    if tt['videos'] and not any(v.get('caption') for v in tt['videos']):lines.append('Có video trong bảng thịnh hành nhưng chưa đọc được caption; chưa đủ dữ liệu để gán quán hoặc món.')
    lines.append('\nPhân tích: tương tác cao trong mẫu không đồng nghĩa viral toàn thị trường. Không suy diễn lượt xem TikTok từ hạng hashtag; cần nhiều lần đo để kết luận tốc độ tăng. Không có dữ liệu thì không tự bịa.')
    raw='\n'.join(lines)
    # No dependence on Gemini for the measured report; optional future synthesis.
    result={'answer':raw,'model':'social_official_readonly','sources':refs[:25],'social_status':{'facebook':[{'brand':b['brand'],'state':b['state'],'count':len(b['posts'])} for b in fb],'tiktok':tt['state'],'measured_facebook':len(measured),'tiktok_videos':len(tt['videos'])},'remaining':max(0,30-agent_status()['used'])}
    with _social_lock:_social_cache[key]=(time.monotonic(),result)
    return result

def _promotion_intent(q):
    n=_market_norm(q)
    if any(x in n for x in ('viet caption','viet content','soan bai','kich ban','lap ke hoach','tao poster','chinh anh')):
        return False
    return any(x in n for x in ('promote','dang day mon','dang quang ba','dang khuyen mai','dang ra mat','dang ban mon gi','mon gi dang hot','mon nao dang hot','mon gi dang trend','xu huong do uong','xu huong mon')) and any(x in n for x in ('mon','do uong','ca phe','banh','thi truong','doi thu','quan'))

def _promotion_research(q, region_key=None):
    n=_market_norm(q)
    region=next((r for r in _market_regions if r[0]!='hn' and (r[0] == region_key if region_key else _market_norm(r[1]) in n)),_market_regions[0])
    queries={
        'hn':['Hà Nội cà phê đồ uống menu mới ra mắt','Hà Nội quán cà phê đồ uống khuyến mãi','Việt Nam chuỗi cà phê trà thức uống ra mắt menu mới','Việt Nam cà phê đồ uống ưu đãi mùa lễ hội'],
        'kr':['카페 신메뉴 음료 출시','커피 프랜차이즈 시즌 음료 프로모션'],
        'cn':['咖啡 茶饮 新品 上市','咖啡 奶茶 优惠 季节新品'],
        'tw':['咖啡 手搖飲 新品 優惠','咖啡 季節限定 飲品'],
        'sea':['Southeast Asia coffee chain new drinks seasonal menu promotion','Singapore Thailand Malaysia cafe new beverage launch'],
        'world':['coffee chains new seasonal drinks promotion menu launch','coffee shop dessert beverage new menu']
    }['hn' if region[0]=='vn' else region[0]]
    key=region[0]
    with _promotion_lock:
        old=_promotion_cache.get(key)
        if old and time.monotonic()-old[0]<300:
            rows,errors,checked=old[1:]
        else: rows=None
    if rows is None:
        rows=[];errors=0
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            jobs=[pool.submit(_market_feed,region,x) for x in queries]
            for job in concurrent.futures.as_completed(jobs):
                try: rows.extend(job.result())
                except Exception: errors+=1
        rows=list({x['id']:x for x in rows}.values())
        rows.sort(key=lambda x:x['published'],reverse=True)
        checked=datetime.now(timezone(timedelta(hours=7))).strftime('%d/%m/%Y %H:%M')
        with _promotion_lock:_promotion_cache[key]=(time.monotonic(),rows,errors,checked)
    # Explicit launch/offer wording required. A headline about a drink alone is not a promotion.
    signals=('ra mat','menu moi','thuc don moi','mon moi','san pham moi','khuyen mai','uu dai','gioi thieu','phien ban gioi han','limited','launch','new menu','new drink','seasonal','promotion','discount','offer','신메뉴','출시','프로모션','新品','上市','優惠','优惠','限定')
    topics=[
        ('Matcha / trà xanh',('matcha','抹茶','말차')),
        ('Cà phê hạt dẻ / hazelnut',('hat de','hazelnut','chestnut')),
        ('Chocolate / cacao',('chocolate','socola','so co la','cacao','cocoa','hot chocolate')),
        ('Trà trái cây',('tra trai cay','fruit tea','tra dao','tra vai','tra dau','水果茶')),
        ('Cà phê kem / latte',('latte','ca phe kem','cream coffee','咖啡拿铁','라떼')),
        ('Croffle / croissant',('croffle','croissant')),
        ('Bánh / dessert',('banh ngot','banh kem','dessert','cake','pastry')),
        ('Trà sữa',('tra sua','milk tea','奶茶')),
        ('Cà phê / espresso',('ca phe','coffee','espresso','커피','咖啡')),
    ]
    hits=[];groups={}
    for row in rows:
        title=_market_norm(row['title'])
        if not any(x in title for x in signals):continue
        if not any(x in title for _,terms in topics for x in terms) and not any(x in title for x in ('do uong','thuc uong','cafe','quan tra','drink','beverage','饮品','음료')):continue
        label=next((label for label,terms in topics if any(x in title for x in terms)),'Món chưa xác định từ tiêu đề')
        groups.setdefault(label,[]).append(row);hits.append(row)
    lines=['GẤU INSIGHT · MÓN ĐANG ĐƯỢC QUẢNG BÁ',
           'Phạm vi: '+('Hà Nội ưu tiên, bổ sung chuỗi tại Việt Nam' if key=='hn' else region[1])+'. Rà soát tin công khai trong 30 ngày gần nhất lúc '+checked+' (giờ Việt Nam).']
    if hits:
        lines.append('Tín hiệu tìm được: '+str(len(hits))+' tiêu đề có dấu hiệu ra mắt hoặc ưu đãi. Đây không phải thống kê doanh số hay độ viral.')
        sections=sorted(groups.items(),key=lambda p:len(p[1]),reverse=True)[:5]
        sample=[x for _,entries in sections for x in entries[:2]]
        sample.extend(x for x in hits[:10] if x not in sample)
        vi={x['url']:x for x in localize(sample,agent_generate)}
        for label,entries in sections:
            lines.append('\n'+label+' — '+str(len(entries))+' tiêu đề')
            for entry in entries[:2]:
                x=vi[entry['url']]
                if x['title']:
                    lines.append('• '+x['title']+' ('+x['published'][:10]+').')
                    if x['summary']:lines.append('Ý chính · '+x['summary'])
                    for point in x.get('points',[]):lines.append('• '+point)
                    if x.get('analysis'):lines.append('Gấu phân tích · '+x['analysis'])
                    if x.get('action'):lines.append('Gợi ý thử · '+x['action'])
        if any(not x['title'] for x in vi.values()):
            lines.append('Một số tiêu đề chưa dịch được. Có thể đọc các bài đã phân tích trong mục Báo quốc tế.')
        lines.append('\nÁp dụng cho dalgom coffee: ưu tiên thử truyền thông món đã có trong menu thuộc nhóm trên; đo số khách hỏi và số ly bán trước khi nhập nguyên liệu mới. Chưa đủ dữ liệu để khẳng định món nào bán chạy nhất.')
    else:
        lines.append('Chưa tìm được tin công khai đủ rõ để xác nhận món nào đang được quảng bá. Không tự gán matcha, cacao hay món mùa lễ hội là xu hướng đã kiểm chứng.')
        lines.append('Gợi ý thử nghiệm riêng cho dalgom coffee (không phải kết quả nghiên cứu): thử truyền thông Matcha Caramel, Orange Americano hoặc combo Original Croffle với đồ uống đã có trong menu.')
    if errors:lines.append('Có '+str(errors)+'/'+str(len(queries))+' truy vấn nguồn tin không phản hồi; độ bao phủ bị hạn chế.')
    lines.append('Lượt quét chỉ có tiêu đề và trích đoạn nếu được cung cấp. Chưa kiểm tra Facebook, TikTok hoặc toàn bộ đối thủ quanh quán.')
    refs=[{'title':x['title'],'source':x['source'],'date':x['published'][:10],'url':x['url']} for x in (vi.values() if hits else []) if x['title']][:10]
    if key not in ('hn','vn'):
        with _daily_lock:
            articles=(_daily_cache.get('report') or {}).get('articles_vi',[])
        article=next((a for a in articles if a.get('region')==region[1] and a.get('scope')=='article'),None)
        if article:
            lines.extend(['\nBẢN TIN ĐÃ LƯU · '+article['source']+' · '+article['date'],article['title'],article['summary']])
            lines.extend('• '+point for point in article['points'])
            for label in ('analysis','limits','action'):
                if article[label]:lines.append({'analysis':'Nhận định','limits':'Giới hạn','action':'Cách thử'}[label]+' · '+article[label])
            refs.insert(0,{k:article[k] for k in ('title','source','date','url')})
    return {'answer':'\n'.join(lines),'model':'live_public_rss','sources':refs,'checked_at':checked,'fallback':False,'remaining':max(0,30-agent_status()['used'])}


@app.route('/api/agents/status')
def agents_status():
    return jsonify(**agent_status(), csrf=session.get('csrf'))

def valid_csrf():
    expected=session.get('csrf') or ''
    return bool(expected and hmac.compare_digest(request.headers.get('X-CSRF-Token',''),expected))



import fabi_reports
import paper_push
_pub_register_push(app, lambda: datetime.now(timezone.utc), valid_csrf)
from redis import Redis
from relay_web import paper_requests
from relay_core import GitHubWake
from relay_store import RedisQueue

# Gấu Dot UI keeps its history and request format, but answers on this server.
# Only existing configured AI is used, bounded by the current daily quota.
def _gau_local_run(job_id):
    job=_gau_queue.claim(job_id) if _gau_queue else None
    if not job:
        return
    question=job["question"]
    answer=None
    sales=False
    context="Bạn là Gấu AI chạy riêng của dalgom coffee, không phải phiên Dot."
    report=None
    try:
        intent=_market_norm(question)
        sales=any(x in intent for x in ("fabi","ipos","doanh thu","hoa don","so don","ban chay","theo ca","tien ban","bao cao hom nay"))
        role="so" if sales else "team"
        if sales:
            ledger=_pub_chat_ledger()
            if ledger:
                summary=fabi_reports.report(ledger)
                context+="\n"+fabi_reports.for_agent(summary)
                paper=_pub_paper(fabi_reports.load(),datetime.now(timezone(timedelta(hours=7))).date())
                # Aggregate-only evidence; never include a customer/invoice identifier.
                context+="\nSố ngày và so sánh đã chốt: "+json.dumps(paper,ensure_ascii=False)[:11000]
            else:
                context+="\nChưa có báo cáo đã đối chiếu. Không đặt số liệu."
        else:
            day=datetime.now(timezone(timedelta(hours=7))).date().isoformat()
            report=_pub_stored("market",day) or _daily_cache.get("report")
        if sales and intent.strip(" .?!") in ("fabi","tom tat fabi","xem bao cao fabi") and ledger:
            answer=fabi_reports.quick(summary)
        else:
            answer=agent_generate(role,question,context,job.get("context") or [],report=report,discussion=sales)
    except Exception:
        if sales and 'summary' in locals():
            answer=fabi_reports.quick(summary)
        else:
            answer="Gấu AI trên Render chưa trả được nội dung ở lượt này. Không chuyển yêu cầu sang Dot; anh có thể thử lại sau."
    answer=brand_copy(str(answer)).strip() or "Chưa có câu trả lời."
    # Preserve full response up to UI article schema limit without pretending chat is a published paper.
    deck=answer[:700]
    remaining=answer[700:700+8*2200]
    sections=[{"heading":"Tiếp theo","text":remaining[i:i+2200]} for i in range(0,len(remaining),2200)]
    result={"mode":"chat","title":"Gấu AI · Render","deck":deck,"sections":sections,"sources":[]}
    try:
        _gau_queue.finish(job_id,job["attempts"],result)
    except Exception:
        app.logger.warning("Local Gấu AI reply not stored")

def _gau_local_send(job_id):
    threading.Thread(target=_gau_local_run,args=(job_id,),daemon=True).start()


_gau_key=os.environ.get('GAU_RELAY_WORKER_KEY','')
_gau_gh_token=os.environ.get('GAU_RELAY_GITHUB_TOKEN','')
_gau_redis_url=os.environ.get('PAPER_PUSH_REDIS','')
_gau_queue=None
if len(_gau_key)>=48 and _gau_gh_token and _gau_redis_url:
    _gau_sender=GitHubWake('hipelnino/gau-relay',1,_gau_gh_token,public_id=1503527732)
    _gau_queue=RedisQueue(Redis.from_url(_gau_redis_url,decode_responses=True,
                         socket_timeout=3,socket_connect_timeout=2),_gau_local_send)

def _gau_open():
    if not _gau_queue: return False
    try:
        return bool(_gau_queue.redis.ping() and (cloudflare_configured() or _pub_available()))
    except Exception:
        return False

def _gau_worker():
    value=request.headers.get('Authorization','').encode('utf-8')
    return len(_gau_key)>=48 and hmac.compare_digest(value,('Bearer '+_gau_key).encode('utf-8'))

app.register_blueprint(paper_requests(_gau_queue,_gau_worker,_gau_open))
_photo_key=os.environ.get('GAU_PHOTO_WORKER_KEY','')
_photo_queue=PhotoJobs(_gau_queue.redis,_gau_sender.send) if _gau_queue else None
app.register_blueprint(create_photo_blueprint(_photo_queue,_photo_key,valid_csrf))



def _fabi_google_auth(authorization):
    verifier=os.environ.get("GAU_FABI_BRIDGE_KEY_SHA256","").strip().lower()
    if not re.fullmatch(r"[a-f0-9]{64}",verifier):
        return False
    if not isinstance(authorization,str) or not authorization.startswith("Bearer "):
        return False
    token=authorization[7:]
    if not re.fullmatch(r"[a-f0-9]{96}",token):
        return False
    return hmac.compare_digest(hashlib.sha256(token.encode("ascii")).hexdigest(),verifier)


@app.post("/api/insight/publish")
def publish_report():
    # Dedicated application-level writer; never grants admin/configuration access.
    from redis.exceptions import RedisError
    store=_pub_configured()
    secret=os.environ.get("GAU_PUBLICATION_KEY","")
    if not store or len(secret)<48:
        return jsonify(error="Publication not configured"),503
    authorization=request.headers.get("Authorization","")
    google_bridge=_fabi_google_auth(authorization)
    if not google_bridge and not store.authenticate(authorization,secret):
        return jsonify(error="Unauthorized"),401
    if request.content_length is None or request.content_length>300000:
        return jsonify(error="Publication too large"),413
    data=request.get_json(silent=True)
    if not isinstance(data,dict) or set(data)!={"kind","document"}:
        return jsonify(error="Invalid publication"),422
    kind,document=data["kind"],data["document"]
    if google_bridge and kind!="fabi-day":
        return jsonify(error="Forbidden publication kind"),403
    try:
        if kind=="market":
            # Reuse the existing article and editorial schema before committing.
            _compact_report(report_copy(document))
        now=datetime.now(timezone(timedelta(hours=7))).date()
        if google_bridge:
            stamp=_pub_validate(kind,document,now)
            raw=json.dumps(document,ensure_ascii=False,separators=(",",":"),sort_keys=True)
            if len(raw.encode())>_PUB_MAX_BYTES:
                return jsonify(error="Publication too large"),413
            if request.args.get("verify")=="1":
                # Read-only check against the existing day. No private records returned.
                existing=store.read(kind,stamp)
                def normalized(doc):
                    if not doc:return None
                    return {**doc,"items":sorted(doc["items"],key=lambda row:row[0])}
                matches=existing is not None and normalized(existing)==normalized(document)
                return jsonify(kind=kind,date=stamp,validated=True,existing_matches=matches,digest=hashlib.sha256(raw.encode()).hexdigest()),200
            # Insert-only: preserve any previously verified edition.
            store.redis.hsetnx(_PUB_PREFIX+kind,stamp,raw)
            if store.redis.hget(_PUB_PREFIX+kind,stamp)!=raw:
                return jsonify(error="A different verified edition already exists"),409
            result={"kind":kind,"date":stamp,"digest":hashlib.sha256(raw.encode()).hexdigest()}
        else:
            result=store.put(kind,document,now)
        saved=store.read(kind,result["date"])
        if saved!=document:
            return jsonify(error="Publication verification failed"),503
    except (ValueError,TypeError,AttributeError,KeyError):
        return jsonify(error="Invalid or unreconciled publication"),422
    except RedisError:
        return jsonify(error="Publication store unavailable"),503
    if kind=="market":
        with _daily_lock:
            candidate=clean_issue(report_copy(document))
            candidate["articles_vi"]=validated_articles(candidate)
            old=_daily_cache["report"]
            if not old or candidate["date"] >= old["date"]:
                if old and old["date"]<candidate["date"]:
                    _archive[old["date"]]=_compact_report(old)
                _daily_cache["report"]=candidate
            else:
                _archive[candidate["date"]]=_compact_report(candidate)
            _daily_cache["error"]=None
    return jsonify(result),200



@app.get("/api/insight/publications")
def publication_manifest():
    store=_pub_configured()
    secret=os.environ.get("GAU_PUBLICATION_KEY","")
    if not store or len(secret)<48:
        return jsonify(error="Publication not configured"),503
    authorization=request.headers.get("Authorization","")
    google_bridge=_fabi_google_auth(authorization)
    if not google_bridge and not store.authenticate(authorization,secret):
        return jsonify(error="Unauthorized"),401
    try:
        docs={kind:{stamp:hashlib.sha256(raw.encode()).hexdigest()
                    for stamp,raw in store.redis.hgetall(_PUB_PREFIX+kind).items()}
              for kind in (["fabi-day"] if google_bridge else sorted(_PUB_KINDS))}
    except RedisError:
        return jsonify(error="Publication store unavailable"),503
    return jsonify(publications=docs)

@app.get("/api/insight/fabi")
def fabi_read():
    try:
        ledger=fabi_reports.load()
    except ValueError:
        return jsonify(error="Báo cáo FABi chưa khớp. Đang giữ nguyên dữ liệu trước đó."),503
    if ledger is None:
        return jsonify(available=False)
    return jsonify(available=True,ledger=ledger,**fabi_reports.report(ledger))


@app.get("/api/insight/paper-sales")
def paper_sales():
    # The existing application login guard protects these aggregates. No file upload or paid AI.
    from datetime import date
    try:
        raw = request.args.get("issue", "")
        issue = date.fromisoformat(raw)
        if issue.isoformat() != raw or issue > datetime.now(timezone(timedelta(hours=7))).date():
            raise ValueError()
    except ValueError:
        return jsonify(error="Ngày số báo không hợp lệ."), 400
    try:
        ledger = fabi_reports.load()
    except ValueError:
        return jsonify(error="Số liệu FABi chưa khớp."), 503
    # Stamp the snapshot with actual coverage, not the current clock or a claimed live sync.
    today = datetime.now(timezone(timedelta(hours=7))).date()
    report_issue = min(issue + timedelta(days=1), today) if request.args.get("edition") in ("revenue", "weekly") else issue
    payload = _pub_paper(ledger, report_issue)
    if request.args.get("edition") == "weekly":
        if issue >= today or issue.weekday() != 6:
            return jsonify(error="Tuần chưa chốt hoặc ngày kết thúc không hợp lệ."), 400
        weekly = payload["comparisons"][1]
        verified = _weekly_editorial(issue.isoformat())
        if verified:
            # Match the named, read-only A01+B04 audit to the standing A01 history.
            if all(weekly[k].get("net") == verified[k]["net"] and weekly[k].get("orders") == verified[k]["orders"]
                   for k in ("current", "reference")):
                weekly.update(product_complete=True, gains=[], losses=[])
                payload["weekly_editorial"] = verified
        if not payload.get("weekly_editorial") and weekly.get("delta"):
            # Assemble the weekly edition directly from the reconciled ledger,
            # without waiting for Dot, a second export, or a market article.
            a,b=weekly["current"],weekly["reference"]
            delta=weekly["delta"]
            money=lambda value:f"{value:,}".replace(",",".")+"đ"
            sections=[
                ["Kết quả tuần đã chốt",f"Doanh thu {money(a['net'])}, {a['orders']} hóa đơn, trung bình {money(a['average'] or 0)}/hóa đơn. Tuần trước {money(b['net'])}, {b['orders']} hóa đơn. Chênh lệch {money(delta['net'])}."],
                ["Tách nguyên nhân số học",f"Phần chênh do lượng hóa đơn {money(delta.get('volume',0))}; phần do giá trị giỏ hàng {money(delta.get('basket',0))}. Đây là phân rã số học, không xác nhận nguyên nhân kinh doanh." if 'volume' in delta else "Chưa đủ hóa đơn để phân rã thay đổi."],
                ["Món bán và phạm vi",f"Tổng số phần trên B04: {a['qty']} so với {b['qty']} tuần trước. Xem bảng món đóng góp tăng/giảm." if weekly.get("product_complete") else "A01 đủ hai tuần, nhưng B04 còn thiếu ngày; không xếp hạng món hoặc suy ra số phần bán."],

                ["Thử nghiệm tuần tới","Quản lý chọn một ca và so cùng thứ tuần trước; đo số hóa đơn, tiền/hóa đơn và lãi góp. Đến cuối tuần đánh giá, dừng chương trình nếu tăng đơn nhưng lãi góp giảm."],
            ]
            payload["weekly_editorial"]={"end":issue.isoformat(),"title":"Doanh thu tuần "+issue.strftime("%d/%m")+" · đối chiếu FABi","sections":sections}
        return jsonify(weekly_comparison=weekly, weekly_editorial=payload.get("weekly_editorial"),
                       snapshot=payload["snapshot"],weekly_shifts=payload.get("weekly_shifts"))
    try:
        archived = _editorial_snapshots().get(issue.isoformat())
        intraday = archived if archived is not None else json.loads(os.environ.get("FABI_PAPER_INTRADAY_V1", "null"))
        if (isinstance(intraday, dict) and intraday.get("date") == issue.isoformat()
                and all(type(intraday.get(k)) is int and intraday[k] >= 0 for k in ("net", "orders", "qty"))
                and isinstance(intraday.get("at"), str) and len(intraday["at"]) == 5
                and isinstance(intraday.get("groups"), list)
                and all(isinstance(g, list) and len(g) == 3 and isinstance(g[0], str)
                        and type(g[1]) is int and type(g[2]) is int and g[1] >= 0 and g[2] >= 0 for g in intraday["groups"])
                and sum(g[1] for g in intraday["groups"]) == intraday["qty"]
                and sum(g[2] for g in intraday["groups"]) == intraday["net"]):
            payload["intraday"] = {k: intraday[k] for k in ("date", "at", "net", "orders", "qty", "groups")}
            editor = intraday.get("editorial")
            if isinstance(editor, dict):
                title, ref, sections = editor.get("title"), editor.get("reference"), editor.get("sections")
                if (isinstance(title, str) and 0 < len(title) <= 200
                        and isinstance(ref, dict) and isinstance(ref.get("date"), str)
                        and date.fromisoformat(ref["date"]).isoformat() == ref["date"] < issue.isoformat()
                        and all(type(ref.get(k)) is int and ref[k] >= 0 for k in ("net", "orders"))
                        and isinstance(sections, list) and 1 <= len(sections) <= 8
                        and all(isinstance(s, list) and len(s) == 2
                                and isinstance(s[0], str) and 0 < len(s[0]) <= 150
                                and isinstance(s[1], str) and 0 < len(s[1]) <= 1800 for s in sections)):
                    payload["intraday"]["editorial"] = {
                        "title": title, "reference": {k: ref[k] for k in ("date", "net", "orders")}, "sections": sections}
    except (ValueError, TypeError):
        pass
    return jsonify(payload)


@app.get("/api/insight/ledger")
def sales_seed():
    import zlib
    raw=os.environ.get('INSIGHT_SALES_V2')
    if not raw:
        return jsonify(version=2,days={},catalog={},hours=[])
    try:
        data=json.loads(zlib.decompress(base64.b64decode(raw,validate=True)))
        if data.get('version')!=2:
            raise ValueError()
    except (ValueError,TypeError,zlib.error):
        return jsonify(error="Chưa đọc được số liệu gốc."),503
    return jsonify(data)


@app.post("/api/insight/import")
def import_excel():
    if not valid_csrf():
        return jsonify(error="Hãy đăng nhập lại để nhập Excel."),403
    from sales_excel import parse_workbooks, InvalidReport
    files=request.files.getlist('files')
    if not 1<=len(files)<=2:
        return jsonify(error="Chọn một file doanh thu, một file mặt hàng hoặc cả hai."),400
    try:
        return jsonify(parse_workbooks(files))
    except InvalidReport as err:
        return jsonify(error=str(err)),422


@app.post("/api/insight/discuss")
def discuss_sales():
    if not valid_csrf():
        return jsonify(error="Phiên hết hạn. Hãy đăng nhập lại."),403
    d=request.get_json(silent=True)
    if not isinstance(d,dict) or not isinstance(d.get('question'),str) or not d['question'].strip():
        return jsonify(error="Nhập câu hỏi cho Gấu."),400
    question=d['question'].strip()
    context=d.get('analysis','')
    if len(question)>5000 or not isinstance(context,str) or len(context)>16400:
        return jsonify(error="Câu hỏi hoặc bảng phân tích quá dài. Hãy chọn kỳ ngắn hơn."),400
    hist=d.get('history',[])
    history=[{'role':row['role'],'text':row['text'][:1700]}
             for row in (hist[-10:] if isinstance(hist,list) else [])
             if isinstance(row,dict) and row.get('role') in ('user','assistant') and isinstance(row.get('text'),str)]
    with _daily_lock:
        report=_daily_cache.get('report')
    try:
        answer=agent_generate("insight",question,context,history,report=report,discussion=True)
        return jsonify(answer=brand_copy(answer))
    except AgentError as err:
        return jsonify(error=str(err)),err.code


@app.route('/api/agents/ask', methods=['POST'])
def agents_ask():
    if not valid_csrf():
        return jsonify(error='Phiên đăng nhập không hợp lệ. Hãy tải lại trang.'),403
    d=request.get_json(silent=True)
    if not isinstance(d,dict):return jsonify(error='Yêu cầu không hợp lệ.'),400
    role=d.get('role')
    q=d.get('question')
    if not isinstance(role,str) or role not in ROLE or not isinstance(q,str) or not q.strip() or len(q)>6000:
        return jsonify(error='Chọn Gấu và nhập câu hỏi từ 1 đến 6000 ký tự.'),400
    scan = d.get("scan")
    if scan is not None:
        if role == "insight" and scan == "social":
            try:
                return jsonify(_social_research(q))
            except Exception:
                return jsonify(error="Chưa đọc được dữ liệu mạng xã hội. Có thể quét báo và website ở mục Thị trường."), 503
        if role != "insight" or scan not in ("hanoi", "korea", "competitors"):
            return jsonify(error="Phạm vi quét thị trường không hợp lệ."), 400
        try:
            if scan == "competitors":
                return jsonify(_competitor_research("So sánh Phê La, MONO Coffee Lab và SOLUS.", synthesize=False))
            report = _promotion_research(q, region_key="kr" if scan == "korea" else "hn")
            if scan == "hanoi" and not report["sources"]:
                comparison = _competitor_research("So sánh Phê La, MONO Coffee Lab và SOLUS.", synthesize=False)
                if comparison["sources"]:
                    report["answer"] += "\n\nĐỐI CHIẾU MENU VÀ THƯƠNG HIỆU\n" + comparison["answer"]
                    report["sources"] = comparison["sources"]
            return jsonify(report)
        except Exception:
            app.logger.warning("DALGOM MARKET SCAN failed scope=%s", scan)
            return jsonify(error="Chưa quét được nguồn công khai. Hãy thử lại."), 503
    ctx=d.get('context','')
    if not isinstance(ctx,str):ctx=''
    hist=d.get('history',[])
    if not isinstance(hist,list):hist=[]
    hist=[{'role':str(x.get('role',''))[:20],'text':str(x.get('text',''))[:2000]} for x in hist[-12:] if isinstance(x,dict)]
    skill=d.get('skill','')
    if not isinstance(skill,str):skill=''
    image=d.get('image')
    img64=None
    if image:
        try:
            if not isinstance(image,str) or len(image)>4000000:raise ValueError()
            raw=base64.b64decode(image.split(',',1)[-1],validate=True)
            with Image.open(io.BytesIO(raw)) as im:
                if im.width*im.height>16000000:raise ValueError()
                im=ImageOps.exif_transpose(im).convert('RGB')
                im.thumbnail((1280,1280))
                buf=io.BytesIO();im.save(buf,'JPEG',quality=85)
                img64=base64.b64encode(buf.getvalue()).decode()
        except Exception:return jsonify(error='Ảnh không hợp lệ hoặc quá lớn.'),400
    intent = _market_norm(q)
    own_page=any(w in intent for w in ('fanpage','facebook','trang fb','page cua quan')) and (
        any(w in intent for w in ('dalgom','cua quan','quan minh','cua toi','nha minh','trang minh')) or
        ('fanpage' in intent and not _competitor_names(q) and 'doi thu' not in intent and 'thi truong' not in intent))
    if not img64 and intent.strip(' ?!.') in ('fanpage','fanpage dalgom','fanpage dalgom coffee',
            'doc fanpage','doc fanpage cua quan','xem fanpage','xem fanpage dalgom coffee',
            'facebook dalgom coffee','xem fanpage cong khai','tom tat fanpage'):
        view=_fb_snapshot()
        return jsonify(answer=public_fanpage.quick(view),sources=public_fanpage.sources(view),model='public_page',local=True)
    # Restrict private data to a direct request. A standard read uses no model quota.
    fabi_ask=not img64 and ("fabi" in intent or "ipos" in intent or role=="so" and
        any(k in intent for k in ("doanh thu","ban chay","so ban","so don","hoa don","ban duoc")))
    if fabi_ask:
        try:
            ledger=_pub_chat_ledger()
        except ValueError:
            return jsonify(error="Chưa đối chiếu được báo cáo FABi."),503
        if ledger:
            summary=fabi_reports.report(ledger)
            if intent.strip(" .?!") in ("fabi","tom tat fabi","xem bao cao fabi","so ban fabi"):
                return jsonify(answer=fabi_reports.quick(summary),model="fabi_reports",local=True)
            ctx=fabi_reports.for_agent(summary)+"\n"+ctx
        else:
            ctx="Chưa có báo cáo FABi trên máy chủ. Không tự đặt số liệu.\n"+ctx
    writing = any(w in intent for w in ("viet bai", "viet giup", "viet cho", "len bai", "tao bai", "soan bai", "viet mot", "caption", "kich ban", "viet content", "lich tuan", "lich dang", "content cho", "bai dang cho"))
    if role in ('insight','team','truong') and not own_page and not fabi_ask and not img64 and not writing and "ban tin" not in intent and "fanpage cua quan" not in intent and _social_intent(q):
        try:
            result=_social_research(q)
            app.logger.warning('DALGOM SOCIAL: fb_measured=%d tt_videos=%d tt_state=%s',result['social_status']['measured_facebook'],result['social_status']['tiktok_videos'],result['social_status']['tiktok'])
            return jsonify(**result)
        except Exception:
            app.logger.warning('DALGOM SOCIAL: failed')
            return jsonify(error='Chưa hoàn thành nghiên cứu mạng xã hội.'),503
    if role in ('insight','team','truong') and not own_page and not fabi_ask and not img64 and not writing and "ban tin" not in intent and _competitor_intent(q):
        try:
            research=_competitor_research(q)
            app.logger.warning('DALGOM COMPETITOR RESEARCH: sources=%d',len(research['sources']))
            return jsonify(**research)
        except Exception:
            app.logger.warning('DALGOM COMPETITOR RESEARCH: failed',exc_info=True)
            return jsonify(error='Chưa hoàn thành nghiên cứu đối thủ trong app.'),503
    if role in ('insight','team','truong') and not own_page and not fabi_ask and not img64 and not writing and "ban tin" not in intent and _promotion_intent(q):
        try:
            research=_promotion_research(q)
            app.logger.warning('DALGOM LIVE PROMOTION: sources=%d',len(research['sources']))
            return jsonify(**research)
        except Exception:
            app.logger.warning('DALGOM LIVE PROMOTION: failed',exc_info=True)
            return jsonify(error='Chưa truy vấn được nguồn tin công khai. Không chuyển sang tab khác.'),503
    try:
        with _daily_lock:report=_daily_cache.get('report')
        source_links=[]
        if own_page or (role in ("truc","viet","team","truong") and not fabi_ask):
            view=_fb_snapshot()
            if own_page:source_links=public_fanpage.sources(view)
            ctx=(public_fanpage.context(view)+"\n"+ctx)[:16500]
        result=agent_generate(role,q.strip(),ctx,hist,skill,img64,report)
        return jsonify(answer=brand_copy(result),sources=source_links,model=VISION_MODEL if img64 else agent_status()['model'],remaining=max(0,30-agent_status()['used']))
    except AgentError as e:
        # Limited offline retrieval: use the saved research brief only for an explicit
        # recommendation request, not as an invented answer to arbitrary chat.
        import unicodedata
        nq=''.join(c for c in unicodedata.normalize('NFD',q.lower().replace('đ','d')) if unicodedata.category(c)!='Mn')
        if role=='insight' and not img64 and e.code in (429,502,503) and ('de xuat' in nq or 'goi y' in nq) and ('mon' in nq or 'do uong' in nq or 'banh' in nq) and ('ha noi' in nq or 'thang' in nq):
            brief=report if isinstance(report,dict) else {}
            rows=[x for x in brief.get('items',[]) if isinstance(x,dict) and x.get('title') and x.get('action')][:3]
            if rows:
                lines=["BẢN TIN ĐÃ LƯU · "+str(brief.get('date','chưa rõ ngày')),"Cloudflare chưa trả lời. Dưới đây là gợi ý trích từ bản tin đã lưu, không phải kết quả nghiên cứu trực tuyến mới."]
                for i,x in enumerate(rows,1):
                    lines.append(str(i)+". "+str(x['title'])+" ("+str(x.get('region','chưa rõ vùng'))+")\nTín hiệu: "+str(x.get('signal','chưa có'))+"\nThử tại dalgom coffee: "+str(x['action'])+"\nLưu ý: "+str(x.get('cons','Cần thử nghiệm trước khi bán.')))
                    if x.get('sources'):
                        src=x['sources'][0]
                        lines[-1]+="\nNguồn lưu trong bản tin: "+str(src.get('name',''))+" · "+str(src.get('url',''))
                lines.append("Chưa có dữ liệu chứng minh món viral tại Hà Nội. Món ngoài Hà Nội chỉ là ý tưởng thử nghiệm, chưa phải nhu cầu đã xác nhận.")
                answer=re.sub(r'(?i)\bdalgom[\s_-]*coffee\b','dalgom coffee','\n\n'.join(lines))
                app.logger.warning('DALGOM INSIGHT saved brief fallback: rows=%d',len(rows))
                return jsonify(answer=answer,model='saved_brief',fallback=True,remaining=max(0,30-agent_status()['used']))
        return jsonify(error=str(e)),e.code
    except Exception:
        app.logger.exception('Agent request failed')
        return jsonify(error='Chưa xử lý được yêu cầu.'),502

@app.get('/departments.js')
def department_script():
    return send_from_directory(WEB,'departments.js')

@app.get('/agent-chat.js')
def agent_chat_script():
    return send_from_directory(WEB,'agent-chat.js')

@app.get('/<any("island-ui.js","island-performance.js","island-office.js","island-ui.css","widget-bear.js","widget-install.js","widget-gallery.js","widget-template.txt","answer.js","answer.css","cost.js","cost-core.js","cost.css","workspace.js","paper.css","paper.js","paper-ask.css","paper-ask.js","paper-push.js","paper-serif.woff2","paper-hoang-cau.svg","sales.js","sales-analysis.js","insight-room.js","workspace.css","weekly-content.js","studio.css","studio-cutout.js","photo-jobs.js","photo-jobs.css","work-board.css","work-board.js","pull-refresh.js"):asset>')
def workspace_asset(asset):
    return send_from_directory(WEB, asset)

# No network calls or background threads at module import.


# The shop's own Page is public-only. No credential checks on login or chat.
def _fb_snapshot():
    # Reuse the existing brief feed on a cold direct visit. Neither this request
    # nor the guest view calls Meta, a chat provider or a logged-in browser.
    start=None
    with _daily_lock:
        if os.environ.get('RENDER') and not _daily_cache["busy"] and (
                not _daily_cache["checked"] or time.monotonic()-_daily_cache["checked"]>120):
            _daily_cache["busy"]=True
            start=threading.Thread(target=_pull_daily,daemon=True)
            start.start()
    if start:start.join(timeout=1.2)
    with _daily_lock:
        reports=[_daily_cache.get("report")]+list(_archive.values())
    return public_fanpage.snapshot(reports)


@app.get("/api/facebook/page")
def facebook_page():
    return jsonify(_fb_snapshot())

@app.post("/api/facebook/page")
def refresh_facebook_page():
    if not valid_csrf():
        return jsonify(error="Phiên đăng nhập không hợp lệ."),403
    return jsonify(_fb_snapshot())

# Public Page research via the official Meta API. Never scrape gated content or forward tokens.
from urllib.parse import urlparse, parse_qs
import re

@app.get('/library')
def feed_library():
    return send_from_directory(WEB,'library.html')

@app.post('/api/library/facebook')
def library_facebook():
    expected=session.get('csrf') or ''
    if not expected or not hmac.compare_digest(request.headers.get('X-CSRF-Token',''),expected):
        return jsonify(error='Phiên đăng nhập không hợp lệ.'),403
    data=request.get_json(silent=True) or {}
    url=data.get('url','') if isinstance(data,dict) else ''
    if not isinstance(url,str) or len(url)>1500:
        return jsonify(error='Link không hợp lệ.'),400
    try:
        u=urlparse(url.strip())
        if u.scheme!='https' or u.hostname not in ('facebook.com','www.facebook.com','m.facebook.com') or u.username or u.password or u.port:
            raise ValueError()
        parts=[p for p in u.path.split('/') if p]
        if public_fanpage.is_shop(parts,u.query):
            return jsonify(_fb_snapshot())
        page=parts[0] if parts else ''
        if page=='profile.php': page=parse_qs(u.query).get('id',[''])[0]
        elif page=='pages' and len(parts)>=3:page=parts[-1]
        if not re.fullmatch(r'[A-Za-z0-9._-]{1,100}',page) or page.lower() in ('share','watch','reel','reels','groups','login','story.php','permalink.php','photo.php','photos','posts','people','profile.php'):
            return jsonify(error='Dùng đường dẫn trang chính facebook.com/ten-trang hoặc ID Trang, không dùng link share rút gọn. Bạn cũng có thể gửi ảnh chụp bài đăng.'),400
    except (ValueError,AttributeError):
        return jsonify(error='Chỉ nhận URL HTTPS chính thức của Facebook.'),400
    token=(os.environ.get('FACEBOOK_PUBLIC_CONTENT_TOKEN') or os.environ.get('FACEBOOK_PAGE_ACCESS_TOKEN') or '').strip()
    if not token:return jsonify(state='unavailable',error='Chưa có mã Meta cho phép đọc Trang.',posts=[]),200
    h={'Authorization':'Bearer '+token}
    try:
        base='https://graph.facebook.com/v27.0/'
        rr=requests.get(base+page,headers=h,params={'fields':'id,name'},timeout=(5,10),allow_redirects=False)
        d=rr.json()
        pid=str(d.get('id',''))
        if rr.status_code!=200 or not pid.isdigit():
            return jsonify(state='unavailable',error='Meta chưa cấp quyền đọc Trang này (mã '+str(d.get('error',{}).get('code','?'))[:10]+'). Hãy thêm ảnh chụp hoặc caption công khai.',posts=[]),200
        rr=requests.get(base+pid+'/published_posts',headers=h,params={'fields':'id,message,created_time,permalink_url','limit':8},timeout=(5,12),allow_redirects=False)
        d=rr.json()
        if rr.status_code!=200 or 'error' in d:
            return jsonify(state='unavailable',page=str(d.get('name',''))[:100],error='Meta chưa cấp Page Public Content Access hoặc mã hết hạn (mã '+str(d.get('error',{}).get('code','?'))[:10]+').',posts=[]),200
        posts=[{'message':str(p.get('message',''))[:1200],'date':str(p.get('created_time',''))[:30],'url':str(p.get('permalink_url',''))[:500]} for p in d.get('data',[])[:8] if isinstance(p,dict)]
        return jsonify(state='read' if posts else 'empty',posts=posts,checked_at=datetime.now(timezone.utc).isoformat(),page_id=pid)
    except (requests.RequestException,ValueError,TypeError,AttributeError):
        return jsonify(state='unavailable',posts=[],error='Chưa đọc được dữ liệu từ Meta. Lưu link và thêm ảnh/caption để phân tích.'),200

@app.get('/work')
def content_workspace():
    return send_from_directory(WEB,'work.html')


@app.get('/api/work/demo')
def content_demo():
    # Only report configuration. Never submit a billable job to test startup.
    return jsonify(state="configured" if cloudflare_configured() else "missing", answer=None)



# Fixed-date independent schedule: no client-supplied data, only status.
from gau_auto import register_auto
register_auto(app, _pub_configured, _compact_report, report_copy)
