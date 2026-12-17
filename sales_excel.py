"""Read exported POS reports. Nothing writes the input workbook to application storage."""
from datetime import date, datetime
from contextlib import closing
from pathlib import Path
import math
import re
import unicodedata
import zipfile

from openpyxl import load_workbook


class InvalidReport(ValueError):
    pass


def clean(v):
    return unicodedata.normalize("NFC", str(v if v is not None else "")).replace("\u200b", "").strip()


def code(v):
    return clean(v).casefold()


def day(v):
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date):
        return v.isoformat()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y %H:%M:%S"):
        try:
            return datetime.strptime(clean(v), fmt).date().isoformat()
        except ValueError:
            continue
    return None


def amount(v, *, empty=False):
    if empty and v in ("", None, "-"):
        return 0
    if isinstance(v, str):
        v = v.strip().replace(" ", "")
        if re.fullmatch(r"-?\d{1,3}(?:[.,]\d{3})+", v):
            v = re.sub(r"[.,]", "", v)
    try:
        x = float(v)
        if not math.isfinite(x) or abs(x) > 10**13 or abs(x-round(x)) > 0.001:
            raise ValueError()
        return round(x)
    except (TypeError, ValueError, OverflowError):
        raise InvalidReport("Có ô tiền hoặc số lượng không hợp lệ. Hãy dùng bản Excel xuất trực tiếp từ máy bán hàng.") from None


def rows(ws, cols=4096, limit=5000):
    if (ws.max_column or 0)>cols or (ws.max_row or 0)>limit or (ws.max_column or 0)*(ws.max_row or 0)>650000:
        raise InvalidReport("Bảng quá rộng hoặc quá dài. Hãy xuất theo tuần hoặc theo tháng.")
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        if i >= limit or len(row)>cols:
            raise InvalidReport("Quá nhiều dòng hoặc cột trong file.")
        yield row


def add(store, k, value):
    if k in store and store[k] != value:
        raise InvalidReport("Hai báo cáo có số liệu khác nhau cho "+str(k)[:30]+". Hãy nhập riêng từng bản đã chốt.")
    store[k]=value


def summary(ws, obj):
    table=rows(ws,cols=30)
    next(table)
    labels=next(table)
    header=[code(v) for v in next(table)]
    rev=next(i for i,s in enumerate(header) if s=="doanh thu")
    orders=next(i for i,s in enumerate(header) if "đơn" in s and "tổng" in s)
    if header.count('doanh thu')!=1 or 'ngày' not in code(labels[0]):
        raise InvalidReport("Hãy xuất doanh thu theo ngày cho riêng một cửa hàng.")
    days={}
    for row in table:
        d=day(row[0])
        if not d:
            if code(row[0]) in ("","tổng","tổng cộng","sum","total"):
                continue
            raise InvalidReport("Không đọc được ngày trong báo cáo doanh thu.")
        n=amount(row[orders])
        if n<0 or d in days:
            raise InvalidReport("Ngày bị lặp hoặc có số hóa đơn âm trong báo cáo doanh thu.")
        days[d]=[amount(row[rev]),n]
    if not days:
        raise InvalidReport("File doanh thu không có dòng theo ngày.")
    for d,v in days.items():
        add(obj['days'].setdefault(d,{}),'s',v)
    return days


def hourly(ws, days, obj):
    # A multi-day hourly breakdown cannot be split reliably among dates.
    hourly=[[0,0] for _ in range(24)]
    seen=set()
    for row in rows(ws,cols=30):
        match=re.match(r'^(\d{1,2})\s*h',code(row[0]))
        if match:
            h=int(match[1])
            if h>=24 or h in seen:
                raise InvalidReport("Giờ bị trùng hoặc nằm ngoài 0–23h.")
            seen.add(h)
            hourly[h]=[amount(row[1]),amount(row[2])]
    if seen:
        if any(sum(x[k] for x in hourly)!=sum(x[k] for x in days.values()) for k in (0,1)):
            raise InvalidReport("Tổng theo giờ lệch tổng theo ngày. Hãy xuất lại báo cáo cùng kỳ.")
        obj['hours'].append({'keys':sorted(days),'rows':hourly})


def products(ws, obj):
    table=rows(ws)
    title=clean(next(table)[0])
    heads=next(table)
    fields=[code(v) for v in next(table)]
    if code(heads[1])!="tên món" or code(heads[3])!="nhóm món":
        raise InvalidReport("Cần báo cáo mặt hàng có mã, tên món và nhóm món.")
    starts=[(day(v),i) for i,v in enumerate(heads) if day(v)]
    # Some one-day exports contain only the total block.
    if not starts:
        dates=re.findall(r'\d{1,2}/\d{1,2}/\d{4}',title)
        if len(dates)>=2 and day(dates[0]) and day(dates[0])==day(dates[1]):
            starts=[(day(dates[0]),5)]
        else:
            raise InvalidReport("Thiếu cột từng ngày. Xuất báo cáo mặt hàng chi tiết theo ngày.")
    if len(starts)!=len({d for d,_ in starts}):
        raise InvalidReport("Bảng mặt hàng có hai cột cùng ngày.")
    columns={}
    for j,(d,i) in enumerate(starts):
        block=fields[i:starts[j+1][1] if j+1<len(starts) else len(fields)]
        try:
            cols=[i+next(k for k,t in enumerate(block) if t in labels) for labels in
                  [('đã bán','số lượng'),('doanh thu (net)','doanh thu thuần'),('doanh thu (gross)','doanh thu gộp')]]
        except StopIteration:
            raise InvalidReport("Bảng mặt hàng thiếu số lượng hoặc doanh thu net/gross.") from None
        columns[d]=cols
    daily={d:{} for d in columns}
    totals=None
    for r in table:
        if not clean(r[1]):
            continue  # group subtotal
        if code(r[0])=='sum' or code(r[1]) in ('tổng','tổng cộng'):
            totals=r
            continue
        name,group=clean(r[1]),clean(r[3]) or 'Khác'
        ident=clean(r[0]) or group+'/'+name
        if ident in ('__proto__','prototype','constructor') or max(map(len,(name,group,ident)))>180:
            raise InvalidReport("Mã hoặc tên món không hợp lệ.")
        add(obj['catalog'],ident,[name,group])
        for d,cols in columns.items():
            metrics=[amount(r[k],empty=True) for k in cols]
            if any(metrics):
                if ident in daily[d]:
                    raise InvalidReport("Mã món trùng trong một ngày. Hãy xuất báo cáo riêng từng cửa hàng.")
                daily[d][ident]=metrics
    if totals is None:
        raise InvalidReport("Bảng mặt hàng thiếu dòng tổng để đối chiếu.")
    for d,items in daily.items():
        if any(sum(r[k] for r in items.values())!=amount(totals[c],empty=True) for k,c in enumerate(columns[d])):
            raise InvalidReport("Tổng món lệch dòng tổng ngày "+d+". Hãy xuất lại Excel gốc.")
        add(obj['days'].setdefault(d,{}),'p',items)


def parse_workbooks(files):
    obj={'version':2,'catalog':{},'days':{},'hours':[]}
    for f in files:
        if Path(getattr(f,'filename',getattr(f,'name',''))).suffix.lower()!='.xlsx':
            raise InvalidReport("Hãy chọn Excel .xlsx xuất từ máy bán hàng.")
        stream=getattr(f,'stream',f)
        try:
            with zipfile.ZipFile(stream) as z:
                if len(z.infolist())>1500 or sum(e.file_size for e in z.infolist())>48*1024*1024:
                    raise InvalidReport("File quá lớn. Hãy chia theo tuần hoặc tháng.")
            stream.seek(0)
            with closing(load_workbook(stream, read_only=True, data_only=True, keep_links=False)) as w:
                sheets={code(s.title):s for s in w.worksheets}
                if 'doanh thu theo ngày' in sheets:
                    days=summary(sheets['doanh thu theo ngày'],obj)
                    if 'doanh thu theo giờ' in sheets:
                        hourly(sheets['doanh thu theo giờ'],days,obj)
                elif 'số lượng' in sheets and 'doanh thu' in sheets and '(gross)' in code(sheets['doanh thu']['A1'].value):
                    raise InvalidReport('B04 này chỉ có doanh thu trước giảm giá. Để đối chiếu tiền thuần, hãy chọn “Xuất báo cáo theo cửa hàng đã chọn” trong FABi.')
                elif 'báo cáo mặt hàng' in code(w.worksheets[0]['A1'].value):
                    # The subsequent all-shops and rollup sheets repeat the first store.
                    stores=[s for s in w.worksheets if code(s.title) not in ('tất cả cửa hàng','tổng hợp')]
                    if len(stores)>1:
                        raise InvalidReport("Chọn báo cáo mặt hàng riêng một cửa hàng.")
                    products(stores[0] if stores else w.worksheets[0],obj)
                else:
                    raise InvalidReport("Chưa nhận diện file. Cần báo cáo doanh thu theo ngày hoặc báo cáo mặt hàng theo ngày.")
        except InvalidReport:
            raise
        except Exception:
            raise InvalidReport("Không đọc được cấu trúc Excel. Hãy xuất lại file .xlsx theo mẫu máy bán hàng của quán.") from None
    if not obj['days']:
        raise InvalidReport("Chưa có ngày bán hàng.")
    for d,x in obj['days'].items():
        if 's' in x and 'p' in x and x['s'][0]!=sum(r[1] for r in x['p'].values()):
            raise InvalidReport("Doanh thu hai file lệch vào "+d+". Hãy chọn hai file xuất cùng thời điểm.")
    return obj
