"""Public RSS discovery, no LLM or paid API. Source headlines are signals, not verified trends."""
import concurrent.futures, datetime as dt, email.utils, hashlib, re, threading, time, unicodedata
from urllib.parse import urlparse
import xml.etree.ElementTree as ET
from html import unescape
import requests

REGIONS=[
 ("hn","Hà Nội","vi","VN","VN:vi",['"Hà Nội" ("quán cà phê" OR "matcha" OR "trà sữa")',
     '"Đống Đa" ("quán cà phê" OR "matcha" OR "tiệm bánh")',
     '"Hà Nội" ("menu mới" OR "đồ uống" OR "quán cafe")']),
 ("kr","Hàn Quốc","ko","KR","KR:ko",["카페 신메뉴 커피 디저트 트렌드"]),
 ("cn","Trung Quốc","zh-CN","CN","CN:zh-Hans",["咖啡 茶饮 烘焙 新品 趋势"]),
 ("tw","Đài Loan","zh-TW","TW","TW:zh-Hant",["咖啡 手搖飲 甜點 新品"]),
 ("sea","Đông Nam Á","en","SG","SG:en",["Southeast Asia cafe new drinks dessert Singapore Thailand Malaysia Indonesia"]),
 ("world","Thế giới","en","US","US:en",["coffee shop new drinks dessert recipe trends"]),
 ("vn","Việt Nam","vi","VN","VN:vi",[
    '("Highlands Coffee" OR "Phúc Long" OR "Katinat" OR "Phê La") ("ra mắt" OR "ưu đãi" OR "món mới")',
    '("trà sữa" OR "matcha" OR "cà phê muối") ("món mới" OR "ưu đãi" OR "thực đơn") Việt Nam',
    '("Gong Cha" OR "Hồng Trà Tuổi Thơ" OR "Mixue" OR "ToCoToCo") ("ưu đãi" OR "ra mắt") Việt Nam',
    '("chuỗi cà phê" OR "tiệm cà phê" OR "quán trà") ("khách hàng" OR "xu hướng") Việt Nam',
    '("bánh ngọt" OR "croissant" OR "croffle") ("quán cà phê" OR "tiệm bánh") Việt Nam'])
]
_lock=threading.Lock()
_state={"items":[],"updated":None,"errors":[],"running":False}
_last=0
TTL=1800

def clean(s):
    return re.sub(r"\s+"," ",s or "").strip()[:600]
def excerpt(item, title, source):
    # Google often returns a single link repeating the title or a list of OTHER articles.
    raw=(item.findtext('description') or '')[:6000]
    if re.search(r'<(?:ol|ul|li)\b',raw,re.I) or len(re.findall(r'<a\b',raw,re.I))>1:
        return ''
    body=clean(unescape(re.sub(r'<[^>]*>', ' ',raw)))
    body=body.removesuffix(source).rstrip(' -–·')
    title=title.removesuffix(' - '+source).strip()
    body=body.removeprefix(title).strip(' -–·')
    if len(body)<36 or body in title or re.search(r'https?://|<[^>]+>',body,re.I):
        return ''
    return body

def get_feed(region,q):
    key,label,lang,country,ceid,_=region
    # Public discovery feed; locale is not proof of geographic relevance.
    resp=requests.get("https://news.google.com/rss/search",params={"q":q+" when:30d","hl":lang,"gl":country,"ceid":ceid},headers={"User-Agent":"DalgomInsight/1.0 RSS reader"},timeout=(4,8),stream=True)
    with resp:
        resp.raise_for_status()
        raw=bytearray()
        for chunk in resp.iter_content(16384):
            raw.extend(chunk)
            if len(raw)>1500000: raise ValueError("feed too large")
    root=ET.fromstring(raw)
    rows=[]
    for x in root.findall("./channel/item")[:12]:
        title=clean(x.findtext("title"))
        link=clean(x.findtext("link"))
        if not title or urlparse(link).scheme!="https": continue
        try:
            date=email.utils.parsedate_to_datetime(x.findtext("pubDate",""))
            if date.tzinfo is None: date=date.replace(tzinfo=dt.timezone.utc)
            age=(dt.datetime.now(dt.timezone.utc)-date).total_seconds()/86400
            if age>30 or age< -1: continue
            published=date.isoformat()
        except Exception: continue
        source=clean(x.findtext("source")) or "Google News RSS"
        uid=hashlib.sha256((source+"|"+title).encode()).hexdigest()[:20]
        place=key
        if key in ('vn','hn'):
            n=norm(title)
            if re.search(r'gia ca phe|ca phe nhan|ca phe ky han|xuat khau|gia nong san',n):continue
            if not re.search(r'ca phe|cafe|tra |matcha|do uong|thuc uong|banh|coffee|katinat|phe la|highlands|tocotoco|mixue|gong cha|phuc long|chagee|starbucks',n):continue
            local=re.search(r'ha noi|dong da|hao nam|lang ha|thanh xuan|cau giay|tay ho',n)
            if not local and re.search(r'trung quoc|han quoc|dai loan|nhat ban|thai lan|singapore|bac kinh|thuong hai|seoul|tokyo',n) and 'viet nam' not in n:
                continue
            place='hn' if local else 'vn'
            label='Hà Nội' if local else 'Việt Nam'
        rows.append(dict(id=uid,title=title,excerpt=excerpt(x,title,source),url=link,source=source,region=place,region_label=label,published=published))
    return rows

def refresh():
    global _last
    rows=[]; errors=[]
    try:
        jobs=[(r,q) for r in REGIONS for q in r[-1]]
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
            futures={ex.submit(get_feed,r,q):r[0] for r,q in jobs}
            for future in concurrent.futures.as_completed(futures):
                try: rows.extend(future.result())
                except Exception: errors.append(futures[future])
        unique={}
        for x in rows:
            if x["id"] not in unique or x["region"] in ("hn","vn"): unique[x["id"]]=x
        rows=sorted(unique.values(),key=lambda x:(x["region"]=="hn",x["published"]),reverse=True)
        with _lock:
            if rows or not errors:
                _state["items"]=rows[:180];_state["updated"]=dt.datetime.now(dt.timezone.utc).isoformat()
            _state["errors"]=sorted(set(errors))
    finally:
        with _lock: _state["running"]=False;_last=time.monotonic()

def snapshot():
    global _last
    with _lock:
        if not _state["running"] and (not _last or time.monotonic()-_last>=TTL):
            _state["running"]=True
            threading.Thread(target=refresh,daemon=True).start()
        return dict(_state,mode="rss_rules",interval_minutes=30)

def norm(s):
    return unicodedata.normalize("NFC","".join(c for c in unicodedata.normalize("NFD",s.lower().replace("đ","d")) if unicodedata.category(c)!="Mn"))
TOPICS=[
 ("Cà phê sữa ngô",["ngo","bap","corn","옥수수","玉米"],"Thử cà phê sữa ngô","Vị ngô ngọt, béo có thể tạo cảm giác quen thuộc và khác biệt; phù hợp thử như món mùa lạnh hoặc món giới hạn.","Ngô có thể lấn mùi cà phê; cần kiểm tra độ ổn định, tách lớp, thời gian chuẩn bị và bảo quản lạnh.","Bản thử 1 ly: 30 ml espresso, 100 ml sữa, 35 ml sữa ngô đã nấu và lọc, 5–10 ml syrup tùy vị; thử nóng hoặc với đá. Đây là công thức R&D đề xuất, không phải công thức gốc xác minh."),
 ("Matcha",["matcha","抹茶","말차"],"Matcha latte / matcha kem","Màu xanh dễ tạo hình ảnh và vị trà có thể thu hút nhóm khách thích đồ uống ít ngọt.","Giá bột, chất lượng nguyên liệu và cạnh tranh; cần kiểm tra độ đắng, độ hòa tan.","Bản thử 1 ly: 2 g matcha, 40 ml nước 75–80°C, 120 ml sữa, 5–10 ml syrup, đá tùy ly. Điều chỉnh theo cost."),
 ("Trà trái cây",["tra trai cay","fruit tea","水果茶","과일차","手搖"],"Trà trái cây theo mùa","Dễ đổi hương vị theo mùa, màu sắc tự nhiên và hợp khách muốn đồ uống thanh.","Chất lượng trái cây theo mùa, hao hụt, vị chua và độ ngọt.","Bản thử: 120 ml trà, 30 ml nước trái cây, 10 ml syrup, 5 ml chanh tùy độ chua, đá."),
 ("Bánh ngọt",["banh","dessert","cake","pastry","甜點","甜品","디저트","烘焙"],"Bánh theo mùa / combo bánh và nước","Tăng cơ hội bán kèm, tạo trải nghiệm chia sẻ và hình ảnh hấp dẫn.","Hạn dùng, tồn kho, dị ứng và năng lực bếp; cần test bán nhỏ.","Chọn 1 bánh thử nghiệm theo nguồn và khả năng bếp; chưa đủ thông tin để đưa công thức sản xuất."),
 ("Cà phê",["coffee","cafe","ca phe","커피","咖啡"],"Cà phê signature","Có thể làm món chủ lực với câu chuyện nguyên liệu và hương vị dễ nhớ.","Cạnh tranh cao, chi phí nguyên liệu và tốc độ phục vụ.","Bắt đầu với công thức espresso/sữa hiện tại của dalgom coffee, thử một biến thể mỗi lần.")
]
def answer(question,region="all"):
    state=snapshot(); q=norm(question); rows=state["items"]
    if region!="all": rows=[x for x in rows if x["region"]==region]
    selected=next((t for t in TOPICS if any(norm(k) in q for k in t[1])),None)
    ranked=[]
    for x in rows:
        title=norm(x["title"])
        score=sum(1 for k in (selected[1] if selected else re.findall(r"\w+",q)) if len(k)>1 and norm(k) in title)
        if score: ranked.append((score,x))
    ranked.sort(key=lambda p:(p[0],p[1]["region"]=="hn",p[1]["published"]),reverse=True)
    refs=[x for _,x in ranked[:6]]
    if not refs and not selected: refs=rows[:6]
    if selected:
        name,_,idea,pros,cons,recipe=selected
        evidence = (f"Có {len(refs)} tiêu đề liên quan trong lượt rà soát. Chưa có số liệu sức bán."
                    if refs else "Chưa có tín hiệu thị trường phù hợp trong lượt rà soát.")
        if any(term in q for term in ("cong thuc", "pha che", "cach lam")):
            body = f"{name} · {recipe}"
        else:
            body = f"{evidence}\n\nDalgom có thể thử: {idea}. {pros}\nCần để ý: {cons}"
    else:
        body = "Bản tin hiện chưa có kết luận cụ thể cho câu hỏi này. Bạn có thể hỏi về một món trong bản tin để xem gợi ý cho dalgom coffee."
    return dict(answer=body,refs=refs,updated=state["updated"],running=state["running"],mode="rules",disclaimer="Phân tích theo quy tắc, không phải ChatGPT; công thức chỉ là thử nghiệm.")
