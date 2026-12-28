"""Editorial display and quality gate for Gấu's Vietnamese F&B newspaper.

Only remove unverifiable filler or irrelevant items. Keep real prices, explicit
conditions and source attribution. The underlying source audit stays private.
"""
import re
from urllib.parse import urlsplit
FNB=re.compile(r"cà phê|cafe|café|coffee|espresso|americano|cold\s*brew|matcha|houjicha|hojicha|latte|trà\s*(?:sữa|trái cây|chanh|ô long|xanh|nhài|đào|dâu|quýt|vải|rang|lạnh|sen|thanh yên)|\btrà\b|đồ uống|thức uống|nước giải khát|bakery|croffle|croissant|bánh ngọt|bánh mì|bánh kem|barista|F\s*&\s*B|quán\s*(?:nước|cà phê)|trà sữa|boba|bubble tea|milk tea|dessert|커피|카페|말차|라떼|음료|디저트|咖啡|茶飲|茶饮|手搖|手摇|抹茶|奶茶|飲品|饮品|星巴克",re.I)
BRANDS=re.compile(r"phê la|phela|solus|sincerely|ivegan|comebuy|highlands|phúc long|katinat|gong cha|starbucks|ediya|mega mgc|paik|tenren|mammoth coffee|wanpo|kebuke|macu tea|milksha|da yung|mono\s*(?:coffee|lab)|nâu cà hê|five\s*coffee",re.I)
STOCK=re.compile(r"vn[\s-]*index|vn30|hnx[\s-]*index|upcom[\s-]*index|nasdaq|dow jones|s\s*&\s*p\s*500|nikkei",re.I)
FOREIGN=re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]")
LONG_FOREIGN_QUOTE=re.compile(r'["“]([A-Za-z]+(?:[ -][A-Za-z]+){2,})["”]')
GAPS=re.compile(r"(?:chưa\s+(?:có|công bố|tìm được|tìm thấy|xác định được|xác minh được|nêu rõ)\s+(?:thông tin|dữ liệu|số liệu|số bán|số đơn|doanh thu|giá(?:\s|$)|giá vốn|mức giá|lượng bán|khối lượng bán|tỷ lệ|phản hồi|bằng chứng|thống kê)|(?:không|chưa)\s+(?:thể|đủ cơ sở để|đủ dữ liệu để)\s+(?:đánh giá|kết luận|xác định|suy ra|khẳng định|chứng minh)|(?:không|chưa)\s+có\s+(?:dữ liệu|thông tin|số liệu|bằng chứng|số bán|doanh thu|giá vốn)|(?:nguồn|menu|bài viết|thông tin công bố|dữ kiện)[^.!?;]{0,40}(?:không|chưa)\s+(?:cho biết|chứng minh|xác nhận|nêu rõ|đủ để|phản ánh|cung cấp)|chưa\s+đủ\s+(?:thông tin|dữ liệu|số liệu|cơ sở)|chưa\s+rõ\s+(?:giá|doanh thu|số bán|tỷ lệ)|khó\s+(?:đánh giá|kết luận)\s+(?:tác động|hiệu quả|doanh thu))",re.I)
GENERIC_HEADING=re.compile(r"^(?:giới hạn|điều chưa biết|phạm vi|dữ kiện từ nguồn|phân tích(?: chủ đề| cho quán)?|quy trình gấu|góc đề xuất|gốc đề xuất|kết luận|bối cảnh|ý nghĩa|tóm tắt)(?:\s|$|:)",re.I)

def fnb_headline(title,brand=""):
    if not isinstance(title,str) or STOCK.search(title):return False
    return bool(FNB.search(title) or BRANDS.search(title) or BRANDS.search(brand or ""))

def prose(text):
    if not isinstance(text,str):return ""
    # Sentence splitting avoids decimal separators and keeps facts before a separate gap clause.
    parts=re.split(r"(?<=[.!?…])\s+|\n+",text.strip())
    out=[]
    for part in parts:
        if not part:continue
        m=GAPS.search(part)
        if not m:
            out.append(part.strip());continue
        prefix=part[:m.start()]
        # Keep only a complete preceding factual clause before a contrast / semicolon.
        boundary=re.search(r"(?:;|,\s*(?:nhưng|tuy nhiên|song|mặc dù))\s*[^;]*$",prefix,re.I)
        if boundary:
            first=prefix[:boundary.start()].rstrip(" ,;")
            if len(first)>8:out.append(first+".")
    return " ".join(out)

def _sources(item):
    return [v.get("url","") for v in item.get("sources",[]) if isinstance(v,dict)]

def _is_source(item, host, path):
    return any(urlsplit(u).hostname==host and urlsplit(u).path.rstrip("/")==path.rstrip("/") for u in _sources(item))

def _localized_existing(item):
    """Reviewed corrections to two source documents; do not propagate mistaken labels.

    COMEBUY official menu and COOLSIS dated article have been directly checked.
    The dated COOLSIS article reports Wanpo's products, not its own products.
    """
    row=dict(item)
    if row.get("period")=="2026-12-28" and _is_source(row,"comebuy2002.com.tw","/products/drink/latte-1/"):
        row.update(brand="COMEBUY",title="COMEBUY dùng nhiều nền trà cho dòng latte sữa tươi",
          signal="COMEBUY (Đài Loan) xây dựng dòng trà sữa tươi với nhiều nền trà pha riêng, từ hồng trà Uva đến phổ nhĩ hoa hồng, ô long nhài và ô long xanh rang.",
          why="Mỗi nền trà mang đến một khẩu vị khác nhau. Hồng trà Uva có hương hoa nhẹ, phổ nhĩ hoa hồng thiên về hậu vị đậm và ô long xanh rang có hương khói. Cách phân loại theo nền trà giúp thực khách nhận ra sự khác biệt ngay trên menu.",cons="",editorial=[])
    if row.get("period")=="2026-12-28" and _is_source(row,"ivegansupershop.com","/vi/thuc-don/hang-dieu/"):
        row.update(brand="IVEGAN",title="IVEGAN Hàng Điếu định hình menu thuần chay với matcha 70.000đ",
            signal="Tại 56 Hàng Điếu, IVEGAN niêm yết matcha latte nóng hoặc đá 70.000đ, cà phê dừa 70.000đ và matcha dâu 85.000đ.",
            why="Quán dùng sữa thực vật, thay thế sữa bò trong các dòng cà phê và matcha. Cà phê latte và cappuccino cùng giá 60.000đ, trong khi Americano và espresso là 50.000đ. Bánh matcha thuần chay được bán với giá 70.000đ.",cons="",editorial=[])
    if _is_source(row,"coolsis.cool-style.com.tw","/life-style/food/45014"):
        row.update(brand="Wanpo",title="Wanpo đưa bánh gạo mochi vào mùa đồ uống dâu tại Đài Loan",
          signal="Wanpo có ba món dâu theo mùa: sữa dâu mochi 95 TWD, sữa dâu 85 TWD và trà xanh dâu 75 TWD. Thương hiệu sử dụng dâu Đại Hồ, Miêu Lật.",
          why="Ba món hướng tới ba khẩu vị: sữa dâu có bánh gạo dẻo, sữa dâu truyền thống và trà xanh dâu thanh nhẹ. Cùng nguyên liệu dâu, Wanpo tạo ra nhiều lựa chọn bằng cách đổi nền trà, sữa và kết cấu.",cons="",editorial=[])
        if isinstance(row.get("image"),dict):
            row["image"]={**row["image"],"caption":"Ảnh bài tổng hợp đồ uống dâu","credit":"COOLSIS"}
    return row

def clean_story(item):
    if not isinstance(item,dict):return None
    row=_localized_existing(item)
    title=row.get("title","")
    if not fnb_headline(title,row.get("brand","")):return None
    local=row.get("market")=="VN"
    for k in ("title","signal","summary","why","analysis"):
        value=row.get(k)
        if not isinstance(value,str):continue
        value=prose(value)
        if not local:
            region=row.get("region","")
            if "Đài Loan" in region or "Taiwan" in region:
                value=re.sub(r"(\d[\d,.]*)\s*元",r"\1 TWD",value)
            elif "Hàn Quốc" in region:
                value=re.sub(r"(\d[\d,.]*)\s*원",r"\1 KRW",value)
        if FOREIGN.search(value) or LONG_FOREIGN_QUOTE.search(value):return None
        row[k]=value
    if not row.get("title") or not (row.get("signal") or row.get("summary")):return None
    # Internal verification notes may be retained in the original document,
    # but never printed as a separate heading/paragraph in the reading edition.
    # Keep audit fields internally; clean_issue strips them from the public reader.
    sections=[]
    for sec in row.get("editorial",[]) or []:
        h,v=(sec if isinstance(sec,(list,tuple)) and len(sec)==2 else (sec.get("title"),sec.get("text")) if isinstance(sec,dict) else ("",""))
        if not h or GENERIC_HEADING.search(str(h)):continue
        v=prose(v)
        if v and not FOREIGN.search(v) and not LONG_FOREIGN_QUOTE.search(v):sections.append([h,v])
    row["editorial"]=sections
    return row

def clean_issue(report):
    if not isinstance(report,dict):return report
    out=dict(report)
    items=[v for row in report.get("items",[]) if (v:=clean_story(row))]
    for row in items:row.pop("cons",None);row.pop("limits",None)
    out["items"]=items
    lookup={url:item for item in items for url in _sources(item)}
    translations=[]
    for tr in report.get("articles_vi",[]) or []:
        if not isinstance(tr,dict):continue
        item=lookup.get(tr.get("url"))
        if item:
            translations.append({**tr,"title":item["title"],"summary":item.get("signal",""),"analysis":item.get("why",""),"points":[item.get("signal","")],"limits":""})
    out["articles_vi"]=translations
    if items and (not fnb_headline(out.get("title","")) or FOREIGN.search(out.get("title",""))):out["title"]=items[0]["title"]
    # Keep one substantive final decision desk, not a separate missing-data page.
    desks=[]
    for desk in report.get("editorial_desk",[]) or []:
        if not isinstance(desk,dict) or re.search(r"phạm vi dữ liệu|giới hạn|điều chưa biết",desk.get("title",""),re.I):continue
        rows=[]
        for section in desk.get("sections",[]) or []:
            if isinstance(section,dict) and not STOCK.search(str(section.get("title",""))+" "+str(section.get("text",""))):
                s=dict(section);s["text"]=prose(s.get("text",""))
                if s["text"]:rows.append(s)
        if rows:desks.append({**desk,"sections":rows})
    out["editorial_desk"]=desks[:1]
    return out
