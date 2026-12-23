"""Read-only FABi CMS report collector. Credentials are injected by the owner's CI."""
import os, re, json, sys, subprocess, pathlib, base64
from datetime import datetime, timedelta, date
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

BASE="https://fabi.ipos.vn"
GAU="https://dalgom-ai-studio.onrender.com"
REPORTS={"D06":("sale-group-by-day",["Ngày chứng từ","Tổng tiền"]),
         "D07":("sale-detail-audit",["Mã hoá đơn","Ngày chứng từ","Giờ ra","Tổng tiền"]),
         "D08":("general-item",["Mã hàng","Tên hàng","Số lượng","Tổng tiền"])}
def require(ok, reason):
    if not ok: raise ValueError(reason)
def money(s):
    s=s.strip().replace("₫","").strip()
    require(re.fullmatch(r"(?:\d+|\d{1,3}(?:[,.]\d{3})+)",s) is not None,"Invalid number")
    return int(s.replace(",","").replace(".",""))
def shift(s):
    m=re.fullmatch(r"(\d{1,2}):(\d{2})(?::(\d{2}))?",s)
    require(m is not None,"Invalid checkout time")
    h,minute,rsec=map(int,(m[1],m[2],m[3] or '0'))
    require(0<=h<24 and 0<=minute<60 and 0<=rsec<60,"Invalid checkout time")
    n=h*60+minute+rsec/60
    return 0 if 420<=n<750 else 1 if 750<=n<1050 else 2 if 1050<=n<1380 else 3
def aggregate(d, reports):
    ds=d.strftime("%d/%m/%Y")
    d06,d07,d08=[reports[k] for k in ("D06","D07","D08")]
    require(len(d06)==1 and d06[0][0]==ds,"D06 wrong date or missing")
    net=money(d06[0][1]); current=[[0,0] for _ in range(4)]; seen=set()
    for id_,stamp,checkout,amt in d07:
        require(stamp==ds and id_ and id_ not in seen,"D07 duplicate/wrong date")
        seen.add(id_); s=shift(checkout);current[s][0]+=money(amt);current[s][1]+=1
    items={}
    for sku,label,qty,total in d08:
        require(sku and label and len(sku)<=180 and len(label)<=180 and sku not in ("__proto__","constructor","prototype"),"Invalid D08 item")
        row=items.setdefault(sku,[sku,label,0,0]);require(row[1]==label,"Conflicting SKU names")
        row[2]+=money(qty);row[3]+=money(total)
    require(sum(v[0] for v in current)==net==sum(v[3] for v in items.values()),"D06/D07/D08 do not reconcile")
    require(len(items)<=500 and (seen or net==0),"Invalid item count")
    return {"date":d.isoformat(),"net":net,"orders":len(seen),"items":sorted(items.values())},current

BLOCKER=None
def inspect_blocker(locator):
    # Observe normal on-screen hit target; never read input values or cookies.
    # Only return tightly bounded public UI labels, redacted for safety.
    global BLOCKER
    try:
        value=locator.evaluate(r"""e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);let node=hit,chain=[];for(let i=0;node&&i<4&&node.tagName!=='BODY';i++,node=node.parentElement){chain.push({tag:node.tagName,role:node.getAttribute('role')||'',id:node.id||'',className:typeof node.className==='string'?node.className:'',label:node.getAttribute('aria-label')||'',text:(node.innerText||'').replace(/\s+/g,' ').slice(0,130)});}return {target:{tag:e.tagName,role:e.getAttribute('role'),className:typeof e.className==='string'?e.className:'',rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]},chain}}""")
        raw=json.dumps(value,ensure_ascii=False)
        for k in ("FABI_USERNAME","FABI_PASSWORD"):
            v=os.environ.get(k)
            if v:raw=raw.replace(v,"[redacted]")
        raw=re.sub(r'[A-Za-z0-9_.+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',"[redacted-email]",raw)
        raw=re.sub(r'(?<!\d)\d{9,}(?!\d)',"[redacted-number]",raw)
        BLOCKER=json.loads(raw[:6000]) if len(raw)<=6000 else None
    except Exception:BLOCKER=None

def dismiss_cookie_consent(page, active_blocker=False):
    # FABi exposes a cookie-consent host that can cover the normal login form.
    # Use visible reject/necessary-only or dismiss controls; never remove an
    # overlay, click through it, or opt into optional tracking.
    global BLOCKER
    host=page.locator("#ipos-cookie-consent")
    if not host.count() or (not active_blocker and not host.is_visible()):return False
    roots=[host]
    if host.locator("iframe").count()==1:
        roots.append(page.frame_locator("#ipos-cookie-consent iframe"))
    reject=re.compile(r"^\s*(Từ chối(?: tất cả)?(?: cookie)?|Không đồng ý|Chỉ (?:chấp nhận )?(?:cookie )?(?:cần thiết|bắt buộc)|Chấp nhận cookie cần thiết|Chỉ sử dụng cookie cần thiết|Tắt cookie không cần thiết|Tiếp tục với cookie cần thiết|Reject(?: all| non-essential)?(?: cookies)?|Decline(?: all)?(?: cookies)?|Deny(?: all)?|Only necessary(?: cookies)?|Necessary(?: cookies)? only|Essential(?: cookies)? only|Accept essential(?: cookies)?(?: only)?|Use necessary cookies|Continue without accepting)\s*$",re.I)
    close=re.compile(r"^\s*(Đóng|Bỏ qua|Close|Dismiss|Skip)\s*$",re.I)
    settings=re.compile(r"^\s*(Cài đặt(?: cookie)?|Tùy chỉnh(?: cookie)?|Tuỳ chỉnh(?: cookie)?|Quản lý (?:cookie|tùy chọn)|Cookie settings|Customize(?: cookies)?|Manage (?:preferences|cookies)|Preferences)\s*$",re.I)
    def choose(pattern,global_safe=False):
        for root in roots+([page] if active_blocker and global_safe else []):
            for candidate in [root.get_by_role("button",name=pattern),root.get_by_text(pattern)]:
                if candidate.count()==1 and candidate.is_visible():
                    candidate.click(timeout=15000,no_wait_after=True);return True
        return False
    necessary=re.compile(r"^\s*(Chỉ (?:chấp nhận )?(?:cookie )?(?:cần thiết|bắt buộc)|Chấp nhận cookie cần thiết|Chỉ sử dụng cookie cần thiết|Only necessary(?: cookies)?|Necessary(?: cookies)? only|Essential(?: cookies)? only|Accept essential(?: cookies)?(?: only)?|Use necessary cookies)\s*$",re.I)
    try:
        if choose(necessary,global_safe=True) or choose(reject,global_safe=True) or choose(close):
            try:host.wait_for(state="hidden",timeout=12000)
            except Exception:pass
            return True
        if choose(settings):
            if choose(reject,global_safe=True) or choose(close):
                try:host.wait_for(state="hidden",timeout=12000)
                except Exception:pass
                return True
    except Exception:pass
    # Only collect visible UI labels, not input values, cookies, or whole source.
    labels=[]
    for root in roots:
        try:
            for b in root.get_by_role("button").all():
                if b.is_visible():
                    label=(b.get_attribute("aria-label") or b.inner_text()).strip()
                    if label:labels.append(label[:100])
        except Exception:pass
    if active_blocker:
        try:
            for b in page.get_by_role("button").all():
                if b.is_visible():
                    label=(b.get_attribute("aria-label") or b.inner_text()).strip()
                    if label and re.search(r"cookie|từ chối|reject|necessary|chấp nhận|đồng ý|accept|consent|tùy chọn",label,re.I):
                        labels.append(label[:100])
        except Exception:pass
    if active_blocker or host.is_visible():
        try:
            if not labels:
                txt=host.inner_text().strip()
                if txt:labels.append(txt[:350])
        except Exception:pass
        raw=json.dumps({"cookie_labels":labels[:12]},ensure_ascii=False)
        for k in ("FABI_USERNAME","FABI_PASSWORD"):
            v=os.environ.get(k)
            if v:raw=raw.replace(v,"[redacted]")
        raw=re.sub(r'[A-Za-z0-9_.+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',"[redacted-email]",raw)
        BLOCKER=json.loads(raw)
        if active_blocker:
            # Private-only masked diagnostic of the visible consent dialog.
            # No credentials, no raw form values, no screenshot in public logs.
            try:
                img=page.screenshot(type="jpeg",quality=32,mask=[page.locator("input"),page.locator("textarea")],timeout=10000)
                if len(img)<=120000:BLOCKER["masked_jpeg"]=base64.b64encode(img).decode("ascii")
                BLOCKER["shadow_open"]=host.evaluate("e=>!!e.shadowRoot")
                BLOCKER["host_visible"]=host.is_visible()
                BLOCKER["iframe_count"]=host.locator("iframe").count()
            except Exception:pass
        # If the host is visually present but no choice is available, do
        # not bypass it; return owner-safe diagnostics when it blocks login.
    return False

def login(page):
    try:
        response=page.goto(BASE+"/login",wait_until="domcontentloaded",timeout=30000)
    except Exception:raise ValueError("login-network")
    if response is not None and response.status>=400:
        raise ValueError("login-access-denied" if response.status in (403,429) else "login-network")
    dismiss_cookie_consent(page,active_blocker=True)
    pwd=page.locator('input[type="password"]').filter(visible=True)
    try:pwd.wait_for(timeout=25000)
    except Exception:
        text=page.locator("body").inner_text().casefold()
        if any(w in text for w in ("captcha","verify you are human","xác minh bạn là","access denied","automated traffic")):
            raise ValueError("login-verification")
        raise ValueError("login-password-field")
    require(pwd.count()==1,"login-password-field")
    # The documented FABi page labels Email and Mật khẩu, but some versions
    # use text type without a placeholder/name. Select only a unique visible
    # identifier on this verified same-origin sign-in page.
    candidates=[
      page.get_by_label(re.compile(r"^Email$",re.I)),
      page.locator('input[type="email"],input[autocomplete="email"],input[name="email"],input[autocomplete="username"]').filter(visible=True),
      page.get_by_placeholder(re.compile(r"Email|địa chỉ email|tài khoản",re.I)),
      page.locator('input[type="text"]:not([readonly])').filter(visible=True)]
    email=next((c for c in candidates if c.count()==1),None)
    require(email is not None,"login-identifier-field")
    require(page.url.startswith(BASE+"/"),"login-origin")
    expected_user=os.environ["FABI_USERNAME"].strip()
    expected_password=os.environ["FABI_PASSWORD"]
    def credentials_match():
        try:return email.input_value()==expected_user and pwd.input_value()==expected_password
        except Exception:return False
    def enter_credentials():
        # Ordinary typing dispatches keyboard/input events needed by the
        # component's validators. Never log or return credential values.
        email.click();email.fill("");email.press_sequentially(expected_user,delay=10)
        pwd.click();pwd.fill("");pwd.press_sequentially(expected_password,delay=10)
        if not credentials_match():raise ValueError("login-field-state")
    try:enter_credentials()
    except ValueError:raise
    except Exception:raise ValueError("login-field-interaction")
    dismiss_cookie_consent(page)
    # Prefer the unique native submit in the actual credential form; FABi's
    # accessible button name can include extra decoration or vary by locale.
    # Do not submit if the form is disabled or a verification challenge appears.
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",os.environ["FABI_USERNAME"].strip()):
        raise ValueError("login-identifier-format")
    pwd.press("Tab")
    dismiss_cookie_consent(page,active_blocker=True)
    if not credentials_match():enter_credentials()
    form=pwd.locator("xpath=ancestor::form[1]")
    label=re.compile(r"^\s*(Đăng nhập|Log\s*in|Sign\s*in)(?:\s+FABi)?\s*$",re.I)
    submitters=[]
    if form.count()==1:
        submitters += [form.locator('button[type="submit"],input[type="submit"]').filter(visible=True),
                       form.get_by_role("button",name=label)]
    submitters += [page.get_by_role("button",name=label),
                   page.locator('button,[role="button"]').filter(has_text=label,visible=True)]
    submits=next((x for x in submitters if x.count()==1),None)
    body=page.locator("body").inner_text().casefold()
    if any(t in body for t in ("verify you are human","xác minh bạn là người","captcha required","automated traffic")):
        raise ValueError("login-verification")
    if submits is not None:
        try:
            submits.wait_for(state="visible",timeout=8000)
            if not submits.is_enabled(): raise ValueError("login-submit-disabled")
            cookie_block=submits.evaluate("e=>{let r=e.getBoundingClientRect(),x=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return x?.id==='ipos-cookie-consent'}")
            if cookie_block and not dismiss_cookie_consent(page,active_blocker=True):
                raise ValueError("login-submit-overlay")
            if not credentials_match():enter_credentials()
            if not credentials_match():raise ValueError("login-field-state")
            submits.click(timeout=25000,no_wait_after=True)
        except ValueError:raise
        except Exception as e:
            # The click may have already been sent before a slow navigation.
            # Never submit a second time; inspect the resulting page instead.
            reason=str(e).lower()
            if "intercepts pointer events" in reason:
                inspect_blocker(submits)
                is_cookie=bool(BLOCKER and any(x.get("id")=="ipos-cookie-consent" for x in BLOCKER.get("chain",[])))
                # The click was rejected before dispatch. Resolve ordinary visible cookie
                # consent controls once at the actual blocking moment; no force click.
                if is_cookie and dismiss_cookie_consent(page,active_blocker=True):
                    try:
                        clear=submits.evaluate("e=>{let r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!hit&&e.contains(hit)}")
                        if not clear:raise ValueError("login-submit-overlay")
                        if not credentials_match():enter_credentials()
                        if not credentials_match():raise ValueError("login-field-state")
                        submits.click(timeout=25000,no_wait_after=True)
                        # Continue normal verification instead of classifying the old timeout.
                        reason=""
                    except ValueError:raise
                    except Exception:raise ValueError("login-submit-action")
                else:raise ValueError("login-submit-overlay")
            if "not visible" in reason:raise ValueError("login-submit-invisible")
            if "not stable" in reason:raise ValueError("login-submit-unstable")
            if "not enabled" in reason:raise ValueError("login-submit-disabled")
            if "target closed" in reason:raise ValueError("login-browser-closed")
            # If action timing was uncertain, continue to the positive signed-in
            # verification below instead of assuming failure or clicking again.
    elif form.count()==1:
        # Native form supports Enter from its password field. No second submit
        # is attempted after clicking a button.
        try:pwd.press("Enter",timeout=25000,no_wait_after=True)
        except Exception:pass
    else:
        raise ValueError("login-submit-missing")
    # Observe visible outcome shortly after normal submission. Some SPA login
    # versions display a message or brand chooser without changing path.
    def messages():
        out=[]
        try:
            for item in page.locator('[role="alert"],.p-toast-message,.p-message,.p-inline-message,[aria-live="assertive"]').all():
                if item.is_visible():
                    txt=item.inner_text().strip()
                    if txt:out.append(txt[:350])
        except Exception:pass
        raw=" ".join(out)
        for k in ("FABI_USERNAME","FABI_PASSWORD"):
            v=os.environ.get(k)
            if v:raw=raw.replace(v,"[redacted]")
        return re.sub(r'[A-Za-z0-9_.+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',"[redacted-email]",raw)[:600]
    def failed_diagnostic(reason):
        global BLOCKER
        diag={"messages":messages(),"route":"/login" if "/login" in page.url else "other","credentials_still_match":credentials_match()}
        try:
            t=page.locator("body").inner_text()[:450]
            for k in ("FABI_USERNAME","FABI_PASSWORD"):
                v=os.environ.get(k)
                if v:t=t.replace(v,"[redacted]")
            diag["visible_text"]=re.sub(r'[A-Za-z0-9_.+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',"[redacted-email]",t)
            img=page.screenshot(type="jpeg",quality=32,mask=[page.locator("input"),page.locator("textarea")],timeout=6000)
            if len(img)<=120000:diag["masked_jpeg"]=base64.b64encode(img).decode("ascii")
        except Exception:pass
        BLOCKER=diag
        raise ValueError(reason)
    for _ in range(14):
        txt=messages().casefold()
        if any(t in txt for t in ("captcha","mã xác thực","xác minh","verify you are human")):
            failed_diagnostic("login-verification")
        if any(t in txt for t in ("không đúng","không chính xác","sai mật khẩu","không hợp lệ","incorrect password","invalid credentials","đăng nhập thất bại")):
            failed_diagnostic("login-rejected")
        if "/login" not in page.url or page.get_by_text("DALGOM COFFEE",exact=True).count():break
        page.wait_for_timeout(1500)
    brand=page.get_by_text("DALGOM COFFEE",exact=True)
    if brand.count()==1 and not page.get_by_role("button",name="DALGOM COFFEE",exact=True).count():
        try:brand.click(timeout=2000)
        except Exception:pass
    # A single normal navigation verifies whether authentication completed.
    if not page.url.startswith(BASE+"/"):failed_diagnostic("login-origin")
    try:
        page.goto(BASE+"/report/accounting/sale-group-by-day",wait_until="domcontentloaded",timeout=25000)
        page.get_by_role("button",name="DALGOM COFFEE",exact=True).wait_for(timeout=20000)
    except Exception:
        failed_diagnostic("login-not-completed" if "/login" in page.url else "login-store-scope")
    require(page.url.startswith(BASE+"/") and "/login" not in page.url,"login-not-completed")
def choose_range(page,start,end,today):
    box=page.get_by_placeholder("Chọn thời gian")
    box.wait_for();box.click()
    if start==end==today:
        page.get_by_role("button",name="Hôm nay",exact=True).click()
    elif start==end==today-timedelta(days=1):
        page.get_by_role("button",name="Hôm qua",exact=True).click()
    elif end==today.replace(day=1)-timedelta(days=1) and start==end.replace(day=1):
        page.get_by_role("button",name="Tháng trước",exact=True).click()
    else:
        groups=page.locator(".p-datepicker-calendar")
        def select(d):
            for _ in range(5):
                headers=groups.locator(".p-datepicker-header").all_inner_texts()
                target=f"Tháng {d.month}\n{d.year}"
                matches=[i for i,h in enumerate(headers) if h.strip()==target]
                if len(matches)==1:break
                page.get_by_role("button",name="Previous Month",exact=True).click()
            require(len(matches)==1,"Date month not verified")
            cell=groups.nth(matches[0]).locator(f'td[aria-label="{d.day}"] span.p-datepicker-day[aria-disabled="false"]')
            require(cell.count()==1,"Calendar date ambiguous")
            cell.click()
        select(start);select(end)
    ds=start.strftime("%d/%m/%Y");de=end.strftime("%d/%m/%Y")
    page.wait_for_function("(v)=>document.querySelector('input[placeholder=\"Chọn thời gian\"]')?.value===v",arg=f"{ds} - {de}")
    page.get_by_text(re.compile(r"Báo cáo được tính từ "+re.escape(ds)+r" 00:00.*"+re.escape(de)+r" 23:59")).wait_for()
def collect_one(page, kind, d, today, end=None):
    path,cols=REPORTS[kind]
    page.goto(BASE+"/report/accounting/"+path,wait_until="domcontentloaded")
    page.get_by_role("button",name="DALGOM COFFEE",exact=True).wait_for(timeout=25000)
    page.locator('[title="DALGOM COFFEE"]').filter(has_text="1/1").wait_for(timeout=20000)
    page.wait_for_function("(k)=>document.title.includes(k)",arg=kind,timeout=20000)
    choose_range(page,d,end or d,today)
    # Wait for visible table to settle; reject pagination instead of partial publish.
    table=page.locator("table").filter(has=page.get_by_role("columnheader",name=cols[0],exact=True))
    table.wait_for(timeout=20000)
    require(table.count()==1,"Ambiguous report table")
    page.wait_for_timeout(3000)
    rows=table.evaluate("""(t,cols)=>{const head=[...t.querySelectorAll('thead th')].map(e=>e.innerText.trim().normalize('NFC')); const ix=cols.map(c=>head.indexOf(c));if(ix.some(n=>n<0))throw Error('Report schema changed');return [...t.querySelectorAll('tbody tr')].map(tr=>{const cells=[...tr.querySelectorAll('td')];if(cells.length!==head.length)throw Error('Report incomplete');return ix.map(i=>cells[i].innerText.trim())})}""",cols)
    require(not page.locator(".p-paginator-next:enabled").count(),"Report pagination requires handling")
    return rows
def collect(page,d,today):
    return aggregate(d,{k:collect_one(page,k,d,today) for k in REPORTS})
def period_bounds(period,today):
    if period=="today":return today,today
    if period=="3d":return today-timedelta(days=3),today-timedelta(days=1)
    if period=="7d":return today-timedelta(days=7),today-timedelta(days=1)
    if period=="last-month":
        end=today.replace(day=1)-timedelta(days=1)
        return end.replace(day=1),end
    raise ValueError("invalid period")
def aggregate_range(period,start,end,reports,now):
    def dt(s):return datetime.strptime(s,"%d/%m/%Y").date()
    daily={};check={}
    for stamp,amount in reports["D06"]:
        d=dt(stamp);require(start<=d<=end and d not in daily,"D06 invalid date")
        daily[d]=money(amount)
    seen=set();shifts=[[0,0] for _ in range(4)];items={}
    for id_,stamp,hh,amount in reports["D07"]:
        d=dt(stamp);require(start<=d<=end and id_ and (d,id_) not in seen,"D07 wrong date/duplicate")
        seen.add((d,id_));m=money(amount);p=check.setdefault(d,[0,0]);p[0]+=m;p[1]+=1
        z=shift(hh);shifts[z][0]+=m;shifts[z][1]+=1
    require(all(daily.get(d,0)==check.get(d,[0,0])[0] for d in set(daily)|set(check)),"D06/D07 daily mismatch")
    for sku,label,qty,total in reports["D08"]:
        require(sku and label and len(label)<=180,"D08 invalid item")
        row=items.setdefault(sku,[label,0,0]);require(row[0]==label,"SKU mismatch")
        row[1]+=money(qty);row[2]+=money(total)
    net=sum(daily.values());orders=len(seen)
    require(net==sum(x[0] for x in shifts)==sum(x[2] for x in items.values()),"D08 total mismatch")
    require(net==0 or orders>0,"invalid order count")
    return {"period":period,"from":start.isoformat(),"to":end.isoformat(),"at":now.strftime("%H:%M %d/%m/%Y"),
            "net":net,"orders":orders,"qty":sum(x[1] for x in items.values()),"average":round(net/orders) if orders else 0,
            "shifts":shifts,"items":sorted(items.values(),key=lambda r:-r[2]),
            "days":[[d.isoformat(),daily.get(d,0),check.get(d,[0,0])[1]] for d in sorted(set(daily)|set(check))],
            "note":"Tạm tính theo giờ truy xuất; chưa chốt ngày" if period=="today" else "Các ngày đã chốt; đã đối chiếu D06, D07, D08"}
def main():
    today=datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    d=today-timedelta(days=1);prior=d-timedelta(days=7)
    period=sys.argv[1] if len(sys.argv)==2 else None
    if period is not None: start,end=period_bounds(period,today)
    # The native Render build installs the pinned driver. The first job installs
    # only its matching Chromium headless shell into an ephemeral private cache.
    os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH","/tmp/gau-fabi-browser")
    marker=pathlib.Path(os.environ["PLAYWRIGHT_BROWSERS_PATH"])/".gau-shell-1.66.1"
    stage="browser-install"
    try:
        if not marker.exists():
            subprocess.run([sys.executable,"-m","playwright","install","chromium","--only-shell"],check=True,timeout=110,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            marker.touch()
        stage="browser-launch"
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,args=["--disable-dev-shm-usage"])
            page=browser.new_page()
            page.set_default_timeout(20000)
            stage="fabi-login"
            login(page)
            stage="fabi-current"
            if period:
                reports={k:collect_one(page,k,start,today,end=end) for k in REPORTS}
                doc=aggregate_range(period,start,end,reports,datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")))
            else:
                doc,current=collect(page,d,today)
                stage="fabi-previous"
                _,previous=collect(page,prior,today)
                doc["shifts"]={"reference":prior.isoformat(),"current":current,"previous":previous}
            browser.close()
        print(json.dumps({"ok":True,"document":doc},ensure_ascii=False,separators=(",",":")))
    except Exception as e:
        code=str(e) if isinstance(e,ValueError) and str(e).startswith("login-") else stage
        print(json.dumps({"ok":False,"stage":code,"blocker":BLOCKER},ensure_ascii=False));sys.exit(1)
if __name__=="__main__":
    main()
