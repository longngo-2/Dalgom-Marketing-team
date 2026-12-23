"""Read-only FABi CMS report collector. Credentials are injected by the owner's CI."""
import os, re, json, sys, subprocess, pathlib
from datetime import datetime, timedelta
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

def login(page):
    page.goto(BASE+"/login",wait_until="domcontentloaded")
    # Only standard visible email/password login; stop for CAPTCHA, OTP or unexpected UI.
    pwd=page.locator('input[type="password"]').filter(visible=True)
    pwd.wait_for(timeout=20000)
    email=page.locator('input[type="email"],input[autocomplete="email"],input[name="email"],input[autocomplete="username"]').filter(visible=True)
    if email.count()!=1:
        email=page.get_by_placeholder(re.compile(r"Email|địa chỉ email|tài khoản",re.I))
    pwd=page.locator('input[type="password"]').filter(visible=True)
    require(email.count()==1 and pwd.count()==1,"FABi login form needs verification")
    email.fill(os.environ["FABI_USERNAME"]);pwd.fill(os.environ["FABI_PASSWORD"])
    login_button=page.get_by_role("button",name=re.compile(r"^Đăng nhập$|^Login$",re.I))
    require(login_button.count()==1,"FABi login action requires verification")
    login_button.click()
    page.get_by_role("button",name="DALGOM COFFEE",exact=True).wait_for(timeout=25000)
    require(page.url.startswith(BASE+"/") and "/login" not in page.url,"FABi login not verified")
def choose_date(page,d,today):
    box=page.get_by_placeholder("Chọn thời gian")
    box.wait_for();box.click()
    if d==today-timedelta(days=1):
        page.get_by_role("button",name="Hôm qua",exact=True).click()
    else:
        groups=page.locator(".p-datepicker-calendar")
        for _ in range(4):
            heads=groups.locator(".p-datepicker-header").all_inner_texts()
            target=f"Tháng {d.month}\n{d.year}"
            matches=[i for i,h in enumerate(heads) if h.strip()==target]
            if len(matches)==1:break
            page.get_by_role("button",name="Previous Month",exact=True).click()
        require(len(matches)==1,"Date month not verified")
        cell=groups.nth(matches[0]).locator(f'td[aria-label="{d.day}"] span.p-datepicker-day[aria-disabled="false"]')
        require(cell.count()==1,"Calendar date ambiguous")
        cell.click();cell.click()
    ds=d.strftime("%d/%m/%Y")
    page.wait_for_function("(v)=>document.querySelector('input[placeholder=\"Chọn thời gian\"]')?.value===v",arg=f"{ds} - {ds}")
    page.get_by_text(re.compile(r"Báo cáo được tính từ "+re.escape(ds)+r" 00:00.*"+re.escape(ds)+r" 23:59")).wait_for()
def collect_one(page, kind, d, today):
    path, cols=REPORTS[kind]
    page.goto(BASE+"/report/accounting/"+path,wait_until="domcontentloaded")
    page.get_by_role("button",name="DALGOM COFFEE",exact=True).wait_for(timeout=25000)
    page.locator('[title="DALGOM COFFEE"]').filter(has_text="1/1").wait_for(timeout=20000)
    page.wait_for_function("(k)=>document.title.includes(k)",arg=kind,timeout=20000)
    choose_date(page,d,today)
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
def main():
    today=datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    d=today-timedelta(days=1);prior=d-timedelta(days=7)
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
            doc,current=collect(page,d,today)
            stage="fabi-previous"
            _,previous=collect(page,prior,today)
            doc["shifts"]={"reference":prior.isoformat(),"current":current,"previous":previous}
            browser.close()
        print(json.dumps({"ok":True,"document":doc},ensure_ascii=False,separators=(",",":")))
    except Exception:
        print(json.dumps({"ok":False,"stage":stage}));sys.exit(1)
if __name__=="__main__":
    main()
