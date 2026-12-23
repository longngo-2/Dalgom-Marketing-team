"""Fixed-date daily collection on Render, woken by an independent scheduler."""
import json, os, sys, subprocess, threading, hmac
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
from flask import request,jsonify
HANOI=ZoneInfo("Asia/Ho_Chi_Minh")
PREFIX="gau:auto:v1:"
LOCK=threading.Lock()
STAGES={"browser-install","browser-launch","fabi-login","fabi-current","fabi-previous","validation","timeout","unavailable","login-password-field","login-identifier-field","login-submit","login-origin","login-verification","login-rejected","login-not-completed"}
def register_auto(app,store_factory,compact,report_copy):
    def keys(now):
        return now.date().isoformat(),(now.date()-timedelta(days=1)).isoformat()
    def status(store,now):
        today,previous=keys(now)
        def state(kind,stamp):
            return "ready" if store.read(kind,stamp) else (store.redis.get(PREFIX+kind+":"+stamp+":status") or "pending")
        fabi=state("fabi-day",previous)
        if not(os.environ.get("FABI_USERNAME") and os.environ.get("FABI_PASSWORD")) and fabi!="ready":fabi="disabled"
        market=state("market",today)
        if market!="ready" and now.hour<8:market="not_due"
        return {"date":today,"fabi":fabi,"market":market,"fabi_probe":store.redis.get(PREFIX+"probe:"+previous+":status") or "pending","fabi_stage":store.redis.get(PREFIX+"fabi-day:"+previous+":stage") or ""}
    def run_fabi(store,now,probe):
        previous=keys(now)[1]
        prefix=PREFIX+("probe" if probe else "fabi-day")+":"+previous
        real=PREFIX+"fabi-day:"+previous
        try:
            script=os.path.join(os.path.dirname(__file__),"fabi_direct.py")
            # Never forward child output, traces, screenshot or private data into logs.
            proc=subprocess.run([sys.executable,script],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=235,text=True)
            obj=json.loads(proc.stdout.strip())
            if not obj.get("ok"):
                stage=obj.get("stage")
                store.redis.set(real+":stage",stage if stage in STAGES else "validation",ex=172800)
                raise ValueError("FABi collection not verified")
            doc=obj["document"]
            if doc.get("date")!=previous:raise ValueError("wrong report date")
            old=store.read("fabi-day",previous)
            if old:
                if doc["net"]!=old["net"] or doc["orders"]!=old["orders"]:
                    store.redis.set(real+":stage","validation",ex=172800);raise ValueError("published totals differ")
            else:
                store.put("fabi-day",doc,now.date())
                if store.read("fabi-day",previous)!=doc:raise ValueError("publication readback differs")
            store.redis.set(prefix+":status","ready",ex=172800)
            store.redis.delete(real+":stage")
        except subprocess.TimeoutExpired:
            store.redis.set(real+":stage","timeout",ex=172800);store.redis.set(prefix+":status","failed",ex=172800)
        except Exception:
            store.redis.set(prefix+":status","failed",ex=172800)
    def run_market(store,now):
        from paper_updates import build
        today=keys(now)[0];prefix=PREFIX+"market:"+today
        try:
            doc=build(now)
            if not doc or not doc.get("items"):raise ValueError("no verified market sources")
            doc["title"]="Báo thị trường · "+now.strftime("%d/%m")
            doc["edition_label"]="Báo sáng "+now.strftime("%d/%m")
            # Use authentic source links; never insert generated report illustrations.
            for item in doc["items"]:
                item.pop("poster",None)
            compact(report_copy(doc))
            if not store.read("market",today):store.put("market",doc,now.date())
            if not store.read("market",today):raise ValueError("market publication missing")
            store.redis.set(prefix+":status","ready",ex=172800)
        except Exception:
            store.redis.set(prefix+":status","failed",ex=172800)
    def acquire(store,prefix,max_attempts,probe=False):
        if probe and store.redis.get(prefix+":status")=="failed":store.redis.delete(prefix+":lock")
        if not store.redis.set(prefix+":lock","1",nx=True,ex=420):return False
        count=store.redis.incr(prefix+":attempts")
        if count==1:store.redis.expire(prefix+":attempts",172800)
        if count>max_attempts:
            store.redis.delete(prefix+":lock");return False
        store.redis.set(prefix+":status","running",ex=420)
        return True
    def work(store,now,probe):
        today,previous=keys(now)
        try:
            # Isolate market and FABi; market runs even if FABi fails.
            due_market=now.hour>=8 and not store.read("market",today)
            if due_market and acquire(store,PREFIX+"market:"+today,4):run_market(store,now)
            configured=bool(os.environ.get("FABI_USERNAME") and os.environ.get("FABI_PASSWORD"))
            if configured and (probe or not store.read("fabi-day",previous)):
                p=PREFIX+("probe" if probe else "fabi-day")+":"+previous
                if acquire(store,p,2 if probe else 4,probe=probe):run_fabi(store,now,probe)
        finally:LOCK.release()
    @app.route("/api/insight/auto-tick",methods=["GET","POST"])
    def auto_tick():
        store=store_factory();now=datetime.now(HANOI)
        if not store:return jsonify(error="not configured"),503
        try:
            current=status(store,now)
            if request.method=="GET":return jsonify(current)
            if request.content_length not in (None,0):return jsonify(error="invalid request"),400
            key=os.environ.get("GAU_PUBLICATION_KEY","")
            probe=bool(len(key)>=48 and hmac.compare_digest(request.headers.get("Authorization","").encode(),("Bearer "+key).encode()) and request.args.get("probe")=="1")
            if not probe:
                if request.headers.get("X-Gau-Schedule")!="1" or request.args:return jsonify(error="invalid request"),400
                if now.hour>=10:return jsonify(current),200
            if LOCK.acquire(blocking=False):
                threading.Thread(target=work,args=(store,now,probe),daemon=True).start()
            return jsonify(status(store,now)),202
        except Exception:
            return jsonify(error="store unavailable"),503
