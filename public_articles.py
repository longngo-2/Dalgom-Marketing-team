"""Supplement opaque news links with dated stories on a small list of public publisher sites."""
from collections import OrderedDict
import concurrent.futures as futures
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
import re
from threading import Lock
import time
from urllib.parse import urljoin, urlsplit
import requests

SITES = (
    ('tw','Đài Loan','TVBS Food','https://supertaste.tvbs.com.tw/food',r'/(?:food|pack)/\d+'),
    ('tw','Đài Loan','CaVa','https://cava.tw/lifestyle/travel-food',r'/(?:topic/news|lifestyle/travel-food)/\d+'),
    ('vn','Việt Nam','VnExpress','https://vnexpress.net/kinh-doanh',r'/[a-z0-9-]+-\d+\.html'),
    ('vn','Việt Nam','Tuổi Trẻ','https://tuoitre.vn/kinh-doanh.htm',r'/[a-z0-9-]+-\d+\.htm'),
    ('vn','Việt Nam','Thanh Niên','https://thanhnien.vn/kinh-te.htm',r'/[a-z0-9-]+-\d+\.htm'),
    ('vn','Việt Nam','CafeF','https://cafef.vn/doanh-nghiep.chn',r'/[a-z0-9-]+-\d+\.chn'),
    ('vn','Việt Nam','Znews','https://znews.vn/doi-song.html',r'/[a-z0-9-]+-post\d+\.html'),
    ('kr','Hàn Quốc','Asia Business Daily','https://view.asiae.co.kr/en/',r'/en/article/\d+'),
    ('kr','Hàn Quốc','Maeil Business Newspaper','https://www.mk.co.kr/en/business/',r'/en/business/\d+'),
    ('kr','Hàn Quốc','Asia Times','https://www.asiatime.co.kr/list/10',r'/article/\d+'),
    ('kr','Hàn Quốc','ET News','https://www.etnews.com/news/section.html?id1=60',r'/\d{14}'),
    ('cn','Trung Quốc','FoodTalks','https://www.foodtalks.cn/news',r'/news/\d+'),
    ('tw','Đài Loan','UDN','https://woman.udn.com/woman/cate/123162',r'/woman/story/\d+/\d+'),
    ('world','Thế giới','World Coffee Portal','https://www.worldcoffeeportal.com/news/',r'/news/[\w-]+/?'),
    ('vn','Việt Nam','Gong Cha','https://gongcha.com.vn/category/tin-tuc/',r'/[\w%.-]+/'),
    ('vn','Việt Nam','Highlands Coffee','https://www.highlandscoffee.com.vn/vn/tin-tuc.html',r'/vn/[\w-]+\.html'),
)
from paper_reader_policy import FNB, fnb_headline
TOPIC = FNB
DAYS = timezone(timedelta(hours=7))
_index = {}
_body = OrderedDict()
_guard = Lock()


def permitted(site,url):
    try:
        parsed=urlsplit(url)
        return (parsed.scheme=='https' and parsed.netloc==urlsplit(site[3]).netloc
                and re.fullmatch(site[4],parsed.path) and not parsed.query and not parsed.fragment)
    except ValueError:
        return False


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip=0
        self.links={}
        self.link=None
        self.buf=None
        self.paragraphs=[]
        self.meta={}
    def handle_starttag(self,tag,pairs):
        if tag in ('nav','header','footer','aside','script','style','form','noscript','svg'):
            self.skip+=1
        if self.skip:return
        a=dict(pairs)
        if tag=='a':
            self.link=a.get('href')
            if self.link:self.links.setdefault(self.link,[])
        elif tag=='p':self.buf=[]
        elif tag=='meta':
            name=a.get('property') or a.get('name') or a.get('itemprop')
            if name and a.get('content'):self.meta[name.lower()]=a['content']
        elif tag=='time' and a.get('datetime'):
            self.meta.setdefault('date',a['datetime'])
    def handle_data(self,data):
        if self.skip:return
        if self.link:self.links[self.link].append(data)
        if self.buf is not None:self.buf.append(data)
    def handle_endtag(self,tag):
        if tag in ('nav','header','footer','aside','script','style','form','noscript','svg'):
            self.skip=max(0,self.skip-1)
        if tag=='a':self.link=None
        if tag=='p' and self.buf is not None:
            t=' '.join(''.join(self.buf).split())
            if len(t)>=32 and t not in self.paragraphs and not re.search(r'로그인|구독|저작권|Copyright|cookies|sign in|đăng nhập|订阅|訂閱|https?://|@',t,re.I):
                self.paragraphs.append(t)
            self.buf=None


def fetch(url):
    with requests.get(url,timeout=(2.5,4),allow_redirects=False,stream=True,
                      headers={'User-Agent':'DalgomInsight/1.1 public article reader'}) as res:
        if res.status_code!=200 or 'text/html' not in res.headers.get('Content-Type',''):
            return None
        raw=bytearray()
        for chunk in res.iter_content(16384):
            raw.extend(chunk)
            if len(raw)>1800000:return None
    parser=Page()
    parser.feed(raw.decode('utf-8',errors='replace'))
    return parser


def discover(site, excluded=()):
    page=fetch(site[3])
    if not page:return []
    found={}
    skipped={str(x).rstrip('/').casefold() for x in excluded}
    for path,bits in page.links.items():
        url=urljoin(site[3],path).split('#')[0].split('?')[0]
        name=' '.join(' '.join(bits).split())
        if url.rstrip('/').casefold() in skipped:continue
        if url!=site[3] and permitted(site,url) and 8<=len(name)<=260 and fnb_headline(name):
            found[url]=dict(region=site[0],region_label=site[1],source=site[2],url=url,title=name)
        if len(found)>=(5 if excluded else 3):break
    return list(found.values())


def published(page,url):
    values=[page.meta.get(k,'') for k in ('article:published_time','datepublished','pubdate','publishdate','parsely-pub-date','date')]
    if urlsplit(url).netloc in ('www.etnews.com','www.asiatime.co.kr'):values.append(url.split('/')[-1])
    now=datetime.now(DAYS).date()
    for s in values:
        m=re.match(r'(20\d{2})[-/.]?(\d\d)[-/.]?(\d\d)',s)
        if not m:continue
        try:
            day=datetime(*map(int,m.groups())).date()
        except ValueError:continue
        return day.isoformat() if 0<=(now-day).days<=30 else ''
    return ''


def read(row):
    url=row['url']
    if not any(permitted(site,url) for site in SITES):return None
    with _guard:
        old=_body.get(url)
        if old and time.monotonic()-old[0]<1800:return old[1]
    page=fetch(url)
    if not page:return None
    day=published(page,url)
    title=page.meta.get('og:title') or row['title']
    if not day or not TOPIC.search(title):return None
    desc=page.meta.get('og:description') or page.meta.get('description','')
    body=page.paragraphs
    content='\n'.join(body)
    if TOPIC.search(content) and len(body)>=3 and len(content)>=260:
        # Only present a full reading when all available paragraphs fit.
        scope='article' if len(content)<=1850 else 'excerpt'
        if scope=='excerpt':
            content=content[:1200]+'\n…\n'+content[-600:]
    elif desc and desc not in title and len(desc)>32:
        scope,content='excerpt',desc[:600]
    else:return None
    result=dict(row,title=title[:250],published=day,excerpt=content,scope=scope)
    with _guard:
        _body[url]=(time.monotonic(),result)
        while len(_body)>90:_body.popitem(last=False)
    return result


def stories(mode):
    sites=[s for s in SITES if mode=='world' or s[0]==mode]
    with _guard:
        todo=[s for s in sites if time.monotonic()-_index.get(s[3],(-1e8,))[0]>=1800]
    with futures.ThreadPoolExecutor(max_workers=6) as pool:
        jobs={pool.submit(discover,s):s for s in todo}
        for future in futures.as_completed(jobs):
            site=jobs[future]
            try:links=future.result()
            except Exception:links=[]
            with _guard:_index[site[3]]=(time.monotonic() if links else time.monotonic()-1620,links)
        with _guard:
            candidates=[rows[i] for i in range(3) for site in sites
                        for rows in [_index[site[3]][1]] if len(rows)>i]
        jobs=[pool.submit(read,row) for row in candidates[:10]]
        results=[]
        for job in jobs:
            try:
                result=job.result()
                if result:results.append(result)
            except Exception:continue
    return results
