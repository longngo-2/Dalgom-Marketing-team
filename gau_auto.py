"""Fixed-date daily collection on Render, woken by an independent scheduler."""
import json, os, sys, subprocess, threading, hmac, re
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
from flask import request,jsonify,session
HANOI=ZoneInfo("Asia/Ho_Chi_Minh")
PREFIX="gau:auto:v1:"
from paper_reader_policy import clean_issue,clean_story
LOCK=threading.Lock()
STAGES={"browser-install","browser-launch","fabi-login","fabi-current","fabi-previous","validation","timeout","unavailable","login-password-field","login-identifier-field","login-submit","login-origin","login-verification","login-rejected","login-not-completed","login-network","login-access-denied","login-field-interaction","login-store-scope","login-identifier-format","login-submit-disabled","login-submit-action","login-submit-missing","login-submit-overlay","login-submit-invisible","login-submit-unstable","login-browser-closed","login-field-state"}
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
        items=clean_issue(store.read("market",today) or {}).get("items",[])
        vn=sum(x.get("market")=="VN" for x in items);intl=sum(x.get("market")=="INT" for x in items)
        if market=="ready" and (vn<4 or intl<4):
            market="running" if store.redis.get(PREFIX+"market:"+today+":status")=="running" else "partial"
        elif now.hour<6 and not items:market="not_due"
        return {"date":today,"fabi":fabi,"market":market,"market_vn":vn,"market_int":intl,"fabi_probe":store.redis.get(PREFIX+"probe-v2:"+previous+":status") or "pending","fabi_stage":store.redis.get(PREFIX+"fabi-day:"+previous+":stage") or ""}
    def run_fabi(store,now,probe):
        previous=keys(now)[1]
        prefix=PREFIX+("probe-v2" if probe else "fabi-day")+":"+previous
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
        from paper_updates import build,_same_story
        today=keys(now)[0];prefix=PREFIX+"market:"+today
        scan={}
        try:
            # Read seven prior editions. Compare primary story URLs, not logos shared by a brand.
            history=[]
            for days in range(1,8):
                prior=store.read("market",(now.date()-timedelta(days=days)).isoformat()) or {}
                history.extend(prior.get("items",[]))
            previous_urls=[item["sources"][0]["url"] for item in history if item.get("sources") and isinstance(item["sources"][0].get("url"),str)]
            old=store.read("market",today)
            cleaned_old=clean_issue(old or {})
            original=cleaned_old.get("items",[])
            missing={k:max(0,4-sum(item.get("market")==k for item in original)) for k in ("VN","INT")}
            if old:
                history.extend(old.get("items",[]))
                history.extend(original)
                previous_urls.extend(item["sources"][0]["url"] for item in old.get("items",[]) if item.get("sources"))
            doc=build(now,previous_urls=previous_urls,previous_items=history,diagnostics=scan,target_counts=missing if old else None)
            if not doc or not doc.get("items") or doc.get("source_method")!="verified_body_ai_editorial":raise ValueError("no verified market editorial")
            if old:
                addition=[]
                for item in doc["items"]:
                    market=item.get("market")
                    if missing.get(market,0)>0 and not any(_same_story(item,earlier) for earlier in history+addition):
                        addition.append(item);missing[market]-=1
                if not addition:raise ValueError("no verified supplementary story")
                urls={x["sources"][0]["url"] for x in addition}
                sections=[]
                for edition in (cleaned_old,doc):
                    for desk in edition.get("editorial_desk",[]):
                        if desk.get("title")!="Góc đề xuất":continue
                        for section in desk.get("sections",[]):
                            if isinstance(section,dict) and section.get("title") and section.get("text") and section not in sections:
                                sections.append(section)
                doc={**cleaned_old,"editorial_desk":[{"title":"Góc đề xuất","sections":sections[:2]}],"items":original+addition,"checked_at":now.isoformat(timespec="seconds"),
                     "articles_vi":cleaned_old.get("articles_vi",[])+[x for x in doc.get("articles_vi",[]) if x.get("url") in urls]}
            doc=clean_issue(doc)
            vn=sum(1 for item in doc["items"] if item.get("market")=="VN")
            intl=sum(1 for item in doc["items"] if item.get("market")=="INT")
            doc["summary"]=f"{vn+intl} bài đã đọc nguồn: {vn} Việt Nam / {intl} quốc tế."
            doc["edition_label"]=("Báo sáng " if vn>=4 and intl>=4 else "Báo kiểm chứng, chưa đủ trang ")+now.strftime("%d/%m")+" · "+now.strftime("%H:%M")

            # Use authentic source links; never insert generated report illustrations.
            for item in doc["items"]:
                item.pop("poster",None)
            compact(report_copy(doc))
            # Append only to the exact existing edition, preserve already verified stories.
            if store.read("market",today)==old:
                if old:store.redis.set(PREFIX+"market:"+today+":pre-reader-quality",json.dumps(old,ensure_ascii=False),ex=604800,nx=True)
                store.put("market",doc,now.date())
            if store.read("market",today)!=doc:raise ValueError("market publication readback differs")
            store.redis.set(prefix+":status","ready" if vn>=4 and intl>=4 else "partial",ex=172800)
            if vn<4 or intl<4:
                safe={"vn":vn,"intl":intl,"read_bodies":scan.get("read_bodies"),"selected_vn":scan.get("selected_vn"),"selected_int":scan.get("selected_int")}
                safe["batches"]={k:[{kk:vv for kk,vv in x.items() if kk in ("rejected","error_type","provider_code","accepted_vn","accepted_int")} for x in v] for k,v in scan.get("batches",{}).items()}
                safe["repairs"]=[{kk:vv for kk,vv in x.items() if kk in ("rejected","error_type","provider_code","accepted_vn","accepted_int")} for x in scan.get("repair",[])]
                app.logger.warning("GAU market partial %s",json.dumps(safe,ensure_ascii=True))
        except Exception as exc:
            # Non-sensitive counters only. No source bodies, private sales, or provider credentials.
            detail={k:scan[k] for k in ('stage','reached','attempted','read_bodies','selected_vn','selected_int','accepted_vn','accepted_int') if k in scan}
            def safe_checks(groups):
                return [{k:v for k,v in x.items() if k in ('error_type','provider_code','reason','rejected','ai_rows','accepted_vn','accepted_int')} for x in groups[:4] if isinstance(x,dict)]
            # Only validation categories and counters, never generated text.
            detail["batches"]={k:safe_checks(v) for k,v in scan.get("batches",{}).items() if isinstance(v,list)}
            detail["repair"]=safe_checks(scan.get("repair",[]))
            detail['error_type']=type(exc).__name__
            app.logger.warning("GAU market failed %s",json.dumps(detail,ensure_ascii=True))
            store.redis.set(prefix+":status","failed",ex=172800)
    def market_probe_key(now,validation=False):
        return PREFIX+("market-validation-v14:" if validation else "market-supplement:")+now.date().isoformat()
    def market_probe_read(store,now,validation=False):
        raw=store.redis.get(market_probe_key(now,validation))
        return json.loads(raw) if raw else {"state":"idle"}
    def market_probe_save(store,now,obj,validation=False):
        store.redis.set(market_probe_key(now,validation),json.dumps(obj,ensure_ascii=False,separators=(",",":")),ex=172800)
    def market_probe_work(store,now,validation=False):
        try:
            from paper_updates import build,review_cached_edition
            old=store.read("market",(now.date()-timedelta(days=1) if validation else now.date()).isoformat())
            seen=[src.get("url") for item in (old or {}).get("items",[]) for src in item.get("sources",[]) if isinstance(src.get("url"),str)]
            scan={}
            raw=store.redis.get(PREFIX+"market-validation-v13:"+now.date().isoformat()) if validation else None
            prior=json.loads(raw) if raw else {}
            if prior.get("state")=="ready" and prior.get("generated_on")=="render" and len(prior.get("report",{}).get("items",[]))==8:
                scan=dict(prior.get("source_checks",{}))
                doc=review_cached_edition(now,prior["report"],scan)
                scan["reused_autonomous_draft"]=True
                scan["stage"]="source_review_verified" if doc else "source_review_failed"
            else:
                doc=build(now,seen,diagnostics=scan)
            if not doc or not doc.get("items"):
                market_probe_save(store,now,{"state":"failed","source_checks":scan},validation);return
            compact(report_copy(doc))
            market_probe_save(store,now,{"state":"ready","report":doc,"source_checks":scan,"generated_on":"render"},validation)
        except Exception:
            market_probe_save(store,now,{"state":"failed"},validation)
        finally:LOCK.release()
    def single_key(now,run=""):
        return PREFIX+"skill-article-v3:"+now.date().isoformat()+(":"+run if run else "")
    def single_read(store,now,run=""):
        raw=store.redis.get(single_key(now,run))
        return json.loads(raw) if raw else {"state":"idle"}
    def single_save(store,now,result,run=""):
        store.redis.set(single_key(now,run),json.dumps(result,ensure_ascii=False,separators=(",",":")),ex=172800)
    def single_work(store,now,run=""):
        scan={}
        try:
            from paper_updates import build_one_article
            old=store.read("market",now.date().isoformat()) or {}
            excluded=[src.get("url") for item in old.get("items",[]) for src in item.get("sources",[]) if isinstance(src.get("url"),str)]
            report=build_one_article(now,excluded,scan)
            if not report or len(report.get("items",[]))!=1:
                single_save(store,now,{"state":"failed","source_checks":scan},run);return
            compact(report_copy(report))
            single_save(store,now,{"state":"ready","generated_on":"render","report":report,"source_checks":scan},run)
        except Exception:
            single_save(store,now,{"state":"failed","source_checks":scan},run)
        finally:LOCK.release()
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
            today_items=clean_issue(store.read("market",today) or {}).get("items",[])
            due_market=now.hour>=6 and any(sum(x.get("market")==k for x in today_items)<4 for k in ("VN","INT"))
            # A bounded extra recovery budget for the independent editorial provider.
            # Preserve the previous attempts and the shared lock; never reset counters.
            from editorial_provider import gemini_configured
            max_market_attempts=8 if gemini_configured() else 4
            if due_market and acquire(store,PREFIX+"market-reader-quality-v1:"+today,max_market_attempts):
                store.redis.set(PREFIX+"market:"+today+":status","running",ex=420)
                run_market(store,now)
            configured=bool(os.environ.get("FABI_USERNAME") and os.environ.get("FABI_PASSWORD"))
            if configured and (probe or not store.read("fabi-day",previous)):
                p=PREFIX+("probe-v2" if probe else "fabi-day")+":"+previous
                if acquire(store,p,2 if probe else 4,probe=probe):run_fabi(store,now,probe)
        finally:LOCK.release()
    @app.route("/api/insight/auto-tick",methods=["GET","POST"])
    def auto_tick():
        store=store_factory();now=datetime.now(HANOI)
        if not store:return jsonify(error="not configured"),503
        try:
            current=status(store,now)
            key=os.environ.get("GAU_PUBLICATION_KEY","")
            authorized=bool(len(key)>=48 and hmac.compare_digest(request.headers.get("Authorization","").encode(),("Bearer "+key).encode()))
            if request.args.get("probe_market") in ("article","article-publish"):
                if not authorized:return jsonify(error="unauthorized"),401
                if set(request.args)-{"probe_market","run"} or len(request.args.getlist("run"))>1:return jsonify(error="invalid request"),400
                run=request.args.get("run","")
                if run and not re.fullmatch(r"[a-z0-9-]{1,24}",run):return jsonify(error="invalid run"),400
                result=single_read(store,now,run)
                if request.method=="GET":return jsonify(result),200
                if request.content_length not in (None,0):return jsonify(error="invalid request"),400
                if request.args["probe_market"]=="article-publish":
                    if result.get("state")=="published":return jsonify(result),200
                    if result.get("state")!="ready":return jsonify(error="not ready"),409
                    if not LOCK.acquire(blocking=False):return jsonify(error="report running"),409
                    try:
                        doc=result["report"];stamp=now.date().isoformat();old=store.read("market",stamp)
                        if not old or doc.get("source_method")!="verified_body_ai_editorial" or len(doc.get("editorial_skills",[]))!=12 or len(doc.get("items",[]))!=1:return jsonify(error="verified article or main edition missing"),409
                        item=doc["items"][0];original=old.get("items",[])
                        seen={x.get("url") for i in original for x in i.get("sources",[])}
                        if item["sources"][0]["url"] in seen or len(original)>=40:return jsonify(error="article already included or edition full"),409
                        merged={**old,"items":[item]+original,"title":old["title"][:85]+" · Gấu bổ sung "+now.strftime("%H:%M"),"checked_at":now.isoformat(timespec="seconds"),"supplement_generated_on":"render","supplement_editorial_skills":doc["editorial_skills"],"supplement_edition_id":doc["edition_id"]}
                        compact(report_copy(merged))
                        store.redis.set(single_key(now,run)+":original",json.dumps(old,ensure_ascii=False),ex=604800)
                        receipt=store.put("market",merged,now.date())
                        if store.read("market",stamp)!=merged:raise ValueError("publication readback failed")
                        result.update(state="published",receipt=receipt,new_articles=1)
                        single_save(store,now,result,run)
                        return jsonify(result),200
                    finally:LOCK.release()
                if result.get("state") in ("running","ready","published"):return jsonify(result),200
                if not LOCK.acquire(blocking=False):return jsonify(error="report running"),409
                single_save(store,now,{"state":"running"},run)
                threading.Thread(target=single_work,args=(store,now,run),daemon=True).start()
                return jsonify(state="running"),202
            if request.args.get("probe_market")=="published":
                if not authorized:return jsonify(error="unauthorized"),401
                if request.method!="GET" or set(request.args)!={"probe_market"}:return jsonify(error="invalid request"),400
                doc=store.read("market",now.date().isoformat())
                return jsonify(state="ready" if doc else "missing",report=doc),200
            if request.args.get("probe_market") in ("1","publish","validate","validate-publish"):
                if not authorized:return jsonify(error="unauthorized"),401
                if set(request.args)!={"probe_market"}:return jsonify(error="invalid request"),400
                validation=request.args["probe_market"] in ("validate","validate-publish")
                result=market_probe_read(store,now,validation)
                if request.method=="GET":return jsonify(result)
                if request.content_length not in (None,0):return jsonify(error="invalid request"),400
                if request.args["probe_market"] in ("publish","validate-publish"):
                    if result.get("state")=="published":return jsonify(result),200
                    if result.get("state")!="ready":return jsonify(error="not ready"),409
                    if not LOCK.acquire(blocking=False):return jsonify(error="report running"),409
                    try:
                        doc=result["report"];stamp=now.date().isoformat();old=store.read("market",stamp)
                        if validation:
                            rows=doc.get("items",[])
                            if doc.get("source_method")!="verified_body_ai_editorial" or sum(x.get("market")=="VN" for x in rows)!=4 or sum(x.get("market")=="INT" for x in rows)!=4 or len(doc.get("editorial_skills",[]))!=12 or not all(x.get("image",{}).get("url") for x in rows):
                                return jsonify(error="full coverage and editorial verification required"),409
                        if not old:return jsonify(error="main edition missing"),409
                        original=old.get("items",[]);items=doc.get("items",[])
                        seen={x.get("url") for item in original for x in item.get("sources",[])}
                        new=[item for item in items if not any(x.get("url") in seen for x in item.get("sources",[]))]
                        if len(new)<1 or len(original)+len(new)>40:return jsonify(error="no new articles or edition full"),409
                        merged={**old,"items":original+new,"title":old["title"][:90]+" · Bổ sung "+now.strftime("%H:%M"),"checked_at":now.isoformat(timespec="seconds"),"supplement_generated_on":"render","supplement_edition_id":doc["edition_id"],"supplement_editorial_skills":doc.get("editorial_skills",[])}
                        if validation:
                            new_urls={x["sources"][0]["url"] for x in new}
                            existing_trans=old.get("articles_vi",[])
                            existing_urls={x.get("url") for x in existing_trans}
                            merged["articles_vi"]=existing_trans+[x for x in doc.get("articles_vi",[]) if x.get("url") in new_urls and x.get("url") not in existing_urls]
                            # Preserve the original decision pages; add the new source-linked proposals within the same page.
                            import copy
                            desks=copy.deepcopy(old.get("editorial_desk",[]))
                            reviewed=doc.get("editorial_desk",[])
                            if desks and reviewed:
                                desks[0]["sections"]=desks[0].get("sections",[])+reviewed[0].get("sections",[])
                            elif reviewed:desks=reviewed
                            merged["editorial_desk"]=desks
                        compact(report_copy(merged))
                        store.redis.set(market_probe_key(now,validation)+":original",json.dumps(old,ensure_ascii=False),ex=604800)
                        receipt=store.put("market",merged,now.date())
                        if store.read("market",stamp)!=merged:raise ValueError("publication readback failed")
                        result.update(state="published",new_articles=len(new),receipt=receipt)
                        market_probe_save(store,now,result,validation)
                        return jsonify(result),200
                    finally:LOCK.release()
                if result.get("state") in ("running","ready","published"):return jsonify(result),200
                if not LOCK.acquire(blocking=False):return jsonify(error="report running"),409
                market_probe_save(store,now,{"state":"running"},validation)
                threading.Thread(target=market_probe_work,args=(store,now,validation),daemon=True).start()
                return jsonify(state="running"),202
            p=request.args.get("probe_period")
            if p is not None:
                if not authorized:return jsonify(error="unauthorized"),401
                if p not in periods or set(request.args)!={"probe_period"}:return jsonify(error="invalid period"),400
                rk=live_key(p,now)
                if request.method=="GET":return jsonify(live_read(store,rk)),200
                if request.content_length not in (None,0):return jsonify(error="invalid request"),400
                if not LOCK.acquire(blocking=False):return jsonify(error="report running"),409
                live_save(store,rk,{"state":"running"})
                threading.Thread(target=live_work,args=(store,rk,p),daemon=True).start()
                return jsonify(state="running"),202
            if request.method=="GET":return jsonify(current)
            if request.content_length not in (None,0):return jsonify(error="invalid request"),400
            probe=bool(authorized and request.args.get("probe")=="1")
            if not probe:
                if request.headers.get("X-Gau-Schedule")!="1" or request.args:return jsonify(error="invalid request"),400
                if now.hour>=12 or (now.hour>=10 and current["market"]=="ready"):return jsonify(current),200
            if LOCK.acquire(blocking=False):
                threading.Thread(target=work,args=(store,now,probe),daemon=True).start()
            return jsonify(status(store,now)),202
        except Exception:
            return jsonify(error="store unavailable"),503

    # Owner-only, on-demand FABi analysis, using the same cloud worker and raw
    # accounting table reconciliation as the nightly task. No Dot/Gmail route.
    periods={"today","3d","7d","last-month"}
    explanations={
        "login-network":"Render chưa kết nối được trang đăng nhập FABi.",
        "login-access-denied":"FABi từ chối truy cập từ máy chủ Render.",
        "login-verification":"FABi yêu cầu xác minh khi đăng nhập; cần thao tác của chủ tài khoản.",
        "login-rejected":"FABi báo thông tin đăng nhập không hợp lệ.",
        "login-password-field":"Render chưa xác minh được ô mật khẩu FABi.",
        "login-identifier-field":"Render chưa xác minh được ô tài khoản FABi.",
        "login-store-scope":"Chưa xác minh được đúng chi nhánh DALGOM COFFEE sau đăng nhập.",
        "login-not-completed":"Chưa đăng nhập FABi thành công.",
        "login-submit":"Không thể xác nhận bước gửi thông tin đăng nhập.",
        "login-identifier-format":"FABi cần địa chỉ email đăng nhập trong FABI_USERNAME.",
        "login-submit-disabled":"FABi chưa cho gửi biểu mẫu. Kiểm tra lại thông tin tài khoản.",
        "login-submit-action":"FABi chưa thực hiện được thao tác đăng nhập.",
        "login-submit-missing":"Render không nhận diện được nút gửi đăng nhập FABi.",
        "login-submit-overlay":"Biểu mẫu FABi đang bị lớp giao diện khác che.",
        "login-submit-invisible":"Nút đăng nhập FABi không hiển thị.",
        "login-submit-unstable":"Biểu mẫu FABi chưa tải ổn định.",
        "login-browser-closed":"Phiên trình duyệt FABi đã đóng trong lúc đăng nhập.",
        "login-field-interaction":"Chưa nhập được tài khoản FABi vào biểu mẫu.",
        "login-field-state":"Biểu mẫu FABi không giữ được đầy đủ hai trường đăng nhập.",
        "fabi-login":"Chưa đăng nhập FABi thành công.",
        "fabi-current":"Chưa đối chiếu đủ ba báo cáo FABi cho kỳ đã chọn.",
        "browser-launch":"Trình đọc FABi chưa khởi động được.",
        "browser-install":"Trình đọc FABi chưa chuẩn bị xong."
    }
    def live_key(period,now):return PREFIX+"live:"+now.date().isoformat()+":"+period
    def live_read(store,key):
        raw=store.redis.get(key)
        return json.loads(raw) if raw else {"state":"idle"}
    def live_save(store,key,result):store.redis.set(key,json.dumps(result,ensure_ascii=False,separators=(",",":")),ex=7200)
    def live_work(store,key,period):
        try:
            script=os.path.join(os.path.dirname(__file__),"fabi_direct.py")
            proc=subprocess.run([sys.executable,script,period],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=235,text=True)
            outcome=json.loads(proc.stdout.strip())
            if not outcome.get("ok"):
                live_save(store,key,{"state":"failed","error":explanations.get(outcome.get("stage"),"Chưa lấy được dữ liệu FABi đã đối chiếu."),"diagnostic":outcome.get("blocker") if str(outcome.get("stage","")).startswith("login-") else None})
                return
            report=outcome["document"]
            if report["period"]!=period or len(report["shifts"])!=4 or sum(x[0] for x in report["shifts"])!=report["net"] or sum(x[2] for x in report["items"])!=report["net"] or sum(x[2] for x in report["days"])!=report["orders"]:
                raise ValueError("report not verified")
            live_save(store,key,{"state":"ready","report":report})
            store.redis.set(PREFIX+"verified:"+period,"1",ex=2592000)
        except Exception:
            live_save(store,key,{"state":"failed","error":"Chưa lấy được báo cáo đã đối chiếu. Anh thử lại sau."})
        finally:
            LOCK.release()
    @app.route("/api/insight/analyze-live",methods=["GET","POST"])
    def analyze_live():
        if not session.get("ok"):
            return jsonify(error="Đăng nhập Gấu trước."),401
        now=datetime.now(HANOI);store=store_factory()
        if not store:return jsonify(error="Kho báo chưa hoạt động."),503
        if request.method=="GET":
            if request.args.get("available")=="1":
                try:return jsonify(available=all(store.redis.get(PREFIX+"verified:"+p)=="1" for p in periods))
                except Exception:return jsonify(available=False)
            period=request.args.get("period")
            if period not in periods:return jsonify(error="Khoảng thời gian không hợp lệ."),400
            try:
                result=live_read(store,live_key(period,now));result.pop("diagnostic",None);return jsonify(result),200
            except Exception:return jsonify(error="Kho báo chưa phản hồi."),503
        token=session.get("csrf") or ""
        if not token or not hmac.compare_digest(token,request.headers.get("X-CSRF-Token","")):return jsonify(error="Phiên đăng nhập hết hạn."),403
        body=request.get_json(silent=True)
        if not isinstance(body,dict) or set(body)!={"period"} or not isinstance(body["period"],str) or body["period"] not in periods:return jsonify(error="Chọn khoảng thời gian hợp lệ."),400
        if not(os.environ.get("FABI_USERNAME") and os.environ.get("FABI_PASSWORD")):return jsonify(error="Chưa có tài khoản FABi trên Render."),503
        if not all(store.redis.get(PREFIX+"verified:"+p)=="1" for p in periods):return jsonify(error="Đang kiểm thử kết nối FABi; tính năng chưa được bật."),503
        period=body["period"];key=live_key(period,now)
        if not LOCK.acquire(blocking=False):
            obj=live_read(store,key)
            if obj.get("state")=="running":return jsonify(obj),202
            return jsonify(error="Gấu đang đồng bộ một báo cáo khác. Đợi một chút rồi thử lại."),409
        try:
            rate=PREFIX+"live-limit:"+now.strftime("%Y%m%d%H")
            count=store.redis.incr(rate)
            if count==1:store.redis.expire(rate,3600)
            if count>8:
                LOCK.release();return jsonify(error="Đã chạm giới hạn truy xuất FABi trong giờ."),429
            live_save(store,key,{"state":"running"})
            threading.Thread(target=live_work,args=(store,key,period),daemon=True).start()
            return jsonify(state="running"),202
        except Exception:
            LOCK.release();return jsonify(error="Không khởi động được báo cáo."),503
