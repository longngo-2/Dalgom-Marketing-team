"""On-demand supplement: bounded scans of public sources, no generation or sales data."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
import hashlib
import re
from urllib.parse import urljoin, urlsplit, urlunsplit

from insight import REGIONS, get_feed, norm
from public_articles import fetch, published, TOPIC

HANOI = timezone(timedelta(hours=7))
# Fixed official indexes. Candidate paths are constrained to this exact origin.
INDEXES = (
    ('vn','Việt Nam','Highlands Coffee','https://www.highlandscoffee.com.vn/vn/tin-tuc.html', r'/vn/[a-zA-Z0-9%._-]+\.html', ''),
    ('vn','Việt Nam','Gong cha','https://gongcha.com.vn/en/category/tin-tuc/', r'/(?:en/)?[a-zA-Z0-9%._-]+/', ''),
    ('vn','Việt Nam','KATINAT','https://katinat.vn/', r'/(?:[a-zA-Z0-9%._-]+/)?[a-zA-Z0-9%._-]+/?', ''),
    ('vn','Việt Nam','Phúc Long','https://phuclong.com.vn/vi', r'/vi/(?:[a-zA-Z0-9%._-]+/){0,2}[a-zA-Z0-9%._-]+/?', ''),
    ('tw','Đài Loan','Da Yung’s','https://www.dayungs.com/hotnews-html/', r'/20\d\d/\d\d/\d\d/[^/]+/?', ''),
    ('tw','Đài Loan','KEBUKE','https://kebuke.com/news/', r'/news/[^/]+/?', ''),
    ('tw','Đài Loan','Starbucks Taiwan','https://www.starbucks.com.tw/stores/allevent.jspx', r'/stores/allevent/show\.jspx', r'n=\d+'),
    ('kr','Hàn Quốc','Mega MGC Coffee','https://www.mega-mgccoffee.com/bbs/?bbs_category=7&bbs_detail_category=&bbs_page=1', r'/bbs/detail/?', r'[A-Za-z0-9%_=+/.-]+'),
)
RSS = (
    ('hn','"Hà Nội" ("cà phê" OR "matcha" OR "trà sữa") ("món mới" OR "ra mắt" OR "khai trương" OR "ưu đãi")'),
    ('vn','("Katinat" OR "Phê La" OR "SOLUS" OR "Highlands Coffee" OR "Gong Cha" OR "Phúc Long") ("món mới" OR "ra mắt" OR "khuyến mãi")'),
    ('kr','카페 겨울 신메뉴 커피 말차 디저트 출시'),
    ('tw','咖啡 飲品 聖誕'),
    ('tw','咖啡 手搖飲 甜點 抹茶 新品'),
    ('vn','cà phê matcha Giáng sinh Việt Nam'),
    ('cn','茶饮 咖啡 新品 烘焙'),
)
REGION_BY_ID = {r[0]: r for r in REGIONS}
TOPICS = (
    (re.compile(r'khai truong|soft opening|grand opening|開幕|開業|오픈'), 'Khai trương',
     'Mở thêm điểm bán không chứng minh có thêm khách. Với quán một điểm, chỉ xem có cách nhận đặt nhóm hoặc biển dẫn khách nào làm đơn giản hơn.',
     'Đếm số hỏi đủ thông tin và số chốt trong hai cuối tuần; không kéo giờ mở theo chuỗi.'),
    (re.compile(r'matcha|抹茶|말차'), 'Matcha',
     'Tách khác biệt về nền, độ ngọt và cách trình bày. Không dùng giá của chuỗi làm giá chuẩn cho quán.',
     'Thử đúng một cách giới thiệu cho món có sẵn, giữ giá và đo số phần trên 100 hóa đơn cùng khung giờ.'),
    (re.compile(r'uu dai|khuyen mai|優惠|買一送一|半價|이벤트|할인|discount|promotion'), 'Ưu đãi',
     'Phải đọc đối tượng, thời gian và điều kiện trước khi dùng làm mốc. Giá dành riêng một nhóm không phải giá chung.',
     'Nếu thử, giới hạn vào một khung giờ vắng và đo doanh thu cùng lãi gộp; không giảm cả menu.'),
    (re.compile(r'banh|croissant|dessert|pastry|bagel|甜點|베이글|디저트'), 'Bánh và đồ uống',
     'Món bánh theo mùa là cơ hội bán kèm, không tự động chứng minh khách sẽ mua cả hai.',
     'Dùng bánh đang có, giữ giá và đếm hóa đơn chứa cả nước lẫn bánh ở các ca cùng thứ.'),
    (re.compile(r'ca phe|coffee|카페|커피|咖啡|cafe|星巴克'), 'Cà phê',
     'Xem tín hiệu này có giúp giới thiệu rõ hơn món hiện có hay không, trước khi nhập thêm nguyên liệu.',
     'Đổi một câu mô tả hoặc một cảnh quay, rồi so số ly trên 100 hóa đơn trong các ca tương đương.'),
    (re.compile(r'tra sua|tra trai|奶茶|茶飲|茶饮|飲品|饮品|手搖|밀크티|버블티|tea|dau|딸기|草莓'), 'Trà và đồ uống',
     'Một vị theo mùa có thể đổi cách khách gọi tên món, nhưng chưa cho biết sức bán ở Hoàng Cầu.',
     'Thử tại quầy với một món đang bán, ghi số lượt gọi và độ ổn định qua các ca trước khi mở rộng.'),
)


def _safe_url(url):
    try:
        p = urlsplit(url)
        if p.scheme == 'https' and p.hostname and not p.username and not p.password and p.port is None:
            return urlunsplit((p.scheme,p.netloc,p.path.rstrip('/') or '/',p.query,''))
    except (ValueError,TypeError):
        pass
    return ''


def _topic(s):
    folded=norm(s)
    return next((item[1:] for item in TOPICS if item[0].search(folded)),None)


def _recent(value, now, days):
    try:
        parsed=date.fromisoformat(value[:10])
        return 0<=(now.date()-parsed).days<=days
    except (ValueError,TypeError,IndexError):
        return False


def _official(site, now, excluded):
    region,place,brand,index,pathy,queryy=site
    page=fetch(index)
    if not page:
        raise ValueError('source unavailable')
    results=[]
    seen=set()
    attempts=0
    for original, parts in page.links.items():
        title=' '.join(' '.join(parts).split())[:170]
        url=_safe_url(urljoin(index,original))
        if not url or url in excluded or url in seen or url==_safe_url(index) or not 10<=len(title)<=170:
            continue
        p=urlsplit(url)
        if p.netloc!=urlsplit(index).netloc or not re.fullmatch(pathy,p.path if not pathy.endswith('/') else p.path+'/'):
            continue
        if (p.query and not queryy) or (queryy and p.query and not re.fullmatch(queryy,p.query)):
            continue
        if not (TOPIC.search(title) or _topic(title)):
            continue
        seen.add(url)
        attempts+=1
        if attempts>2:
            break
        # Keep the exact allowed source URL, including the original trailing slash.
        exact=urljoin(index,original).split('#')[0]
        body=fetch(exact)
        if not body:
            continue
        source_title=(body.meta.get('og:title') or title).strip()[:155]
        d=published(body,exact)
        if not d and p.netloc=='www.dayungs.com':
            d=p.path[1:11].replace('/','-')
        topic=_topic(source_title)
        if not _recent(d,now,14) or not topic:
            continue
        results.append(dict(region=region,place=place,brand=brand,url=exact,
                            source_title=source_title,date=d,topic=topic,official=True))
        if len(results)>=2:
            break
    return results


def _rss(region, query, now, excluded):
    out=[]
    for row in get_feed(REGION_BY_ID[region],query)[:8]:
        title=row['title'].removesuffix(' - '+row['source'])[:155]
        url=_safe_url(row['url'])
        topic=_topic(title)
        if not url or url in excluded or not topic or not _recent(row['published'],now,7):
            continue
        out.append(dict(region=row['region'],place=row['region_label'],brand=row['source'][:66],
                        url=row['url'], source_title=title,date=row['published'][:10],
                        topic=topic, official=False))
    return out


def _entry(row):
    title,why,action=row['topic']
    is_local=row['region'] in ('vn','hn')
    headline=row['source_title'] if is_local else title+' · '+row['brand']
    return dict(id='live-'+hashlib.sha256(_safe_url(row['url']).encode()).hexdigest()[:14],
                brand=row['brand'], region=row['place'], market='VN' if is_local else 'INT',
                title=headline, kind=title, period=row['date'],
                signal=(f'{row["brand"]} đăng ngày {row["date"]}. Đã mở nguồn chính thức.' if row['official']
                        else f'{row["brand"]}, ngày {row["date"]}. Đầu mối từ nguồn tin công khai; chưa đối chiếu nội dung bài gốc.'),
                editorial=[dict(title='Tiêu đề nguồn',text=row['source_title']),
                           dict(title='Đọc dưới góc quán local',text=why),
                           dict(title='Cách kiểm chứng nếu phù hợp',text=action),
                           dict(title='Chưa thể kết luận',text='Đây là một nguồn tin, chưa có số bán hoặc bằng chứng khách tại quán sẽ phản ứng tương tự.')],
                sources=[dict(name=row['brand']+(' · chính thức' if row['official'] else ' · đầu mối RSS'),url=row['url'])])


def build(now, previous_urls=(), diagnostics=None):
    excluded={v for u in previous_urls if (v:=_safe_url(u))}
    rows=[]
    reached=0
    with ThreadPoolExecutor(max_workers=8) as pool:
        jobs=[pool.submit(_official,site,now,excluded) for site in INDEXES]
        jobs.extend(pool.submit(_rss,r,q,now,excluded) for r,q in RSS)
        for job in as_completed(jobs):
            try:
                rows.extend(job.result())
                reached+=1
            except Exception:continue
    if diagnostics is not None:diagnostics.update(reached=reached,attempted=len(INDEXES)+len(RSS))
    rows.sort(key=lambda r:(r['official'],r['date'],r['region']=='hn'),reverse=True)
    articles=[]
    observed=set()
    limits={'VN':4,'INT':4}
    for row in rows:
        title=norm(row['source_title']).strip()
        key=_safe_url(row['url'])
        if not key or title in observed or key in observed:
            continue
        market='VN' if row['region'] in ('vn','hn') else 'INT'
        if not limits[market]:continue
        observed.update([title,key])
        limits[market]-=1
        articles.append(row)
    if not articles:
        return None
    official=sum(r['official'] for r in articles)
    return dict(version=1,date=now.date().isoformat(),edition_id='extra-'+now.strftime('%Y%m%d-%H%M%S'),
                edition_label='Số bổ sung '+now.strftime('%H:%M · %d/%m'),
                checked_at=now.isoformat(timespec='seconds'),
                title='Báo đọc thêm · '+now.strftime('%H:%M'),
                summary=f'{len(articles)} mục đọc thêm, {official} nguồn chính thức đã mở. Ngày đăng ghi theo từng bài.',
                coverage=f'Đã quét lúc {now.strftime("%H:%M ngày %d/%m")}, giờ Hà Nội. Không có đủ tin thì không thêm cho đủ trang.',
                items=[_entry(r) for r in articles],
                editorial_desk=[
                    dict(title='Chọn một điều để làm, không lấy số lượng làm thước đo',
                         intro='Đọc số bổ sung như tập đầu mối để kiểm tra, không phải toàn bộ thị trường.',
                         sections=[dict(title='Ưu tiên nguồn',
                                        text='Mở bài gốc trước khi lấy giá, tên món hoặc thể lệ. Tin chỉ thấy qua tiêu đề chưa đủ để quyết định thay công thức hay chạy giảm giá.')]),
                    dict(title='Giữ chi phí thử thấp',
                         sections=[dict(title='Một biến mỗi lần',
                                        text='Ưu tiên món quán đang có và một câu giới thiệu khác, đo theo ca cùng thứ. Nếu ngoài quầy đang quá tải hoặc chữ trên menu chưa rõ, sửa thao tác và nội dung trước khi nhập thêm nguyên liệu.')])])
