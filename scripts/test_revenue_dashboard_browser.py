"""Test the served inline revenue dashboard with synthetic reconciled records."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import functools, os, sys
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from fabi_reports import category_breakdown
d='2026-12-27';ref='2026-12-20'
catalog={'a':['Cà phê nâu',''],'b':['Trà nhài',''],'c':['Phô mai mặn Croffle',''],'z':['Croffle dừa',''],'m':['Matcha Latte',''],'s':['Soda vải','']}
a={'a':[9,400000],'b':[6,300000],'c':[2,120000],'m':[3,180000],'s':[2,100000]}
b={'a':[6,270000],'b':[8,400000],'c':[4,240000],'z':[1,65000],'m':[2,120000]}
def period(day,p,n):
    return dict(start=day,end=day,missing=[],missing_items=[],days=1,products=p,net=sum(v[1] for v in p.values()),orders=n,average=round(sum(v[1] for v in p.values())/n))
cur,old=period(d,a,15),period(ref,b,17)
cat=category_breakdown(cur,old,catalog)
del cur['products'],old['products']
cmp={'label':'Cùng thứ','current':cur,'reference':old,'delta':{'net':cur['net']-old['net'],'net_pct':round(100*(cur['net']-old['net'])/old['net'],1),'orders':-2,'orders_pct':-11.8,'average':cur['average']-old['average']},'categories':cat,'product_complete':True}
data={'snapshot':d,'daily':cur,'same_weekday':cmp,'comparisons':[],'shift_summary':{'date':d,'reference':ref,'current':[[300000,5],[500000,6],[300000,4],[0,0]],'previous':[[300000,5],[400000,5],[395000,7],[0,0]]}}
report={'version':1,'date':'2026-12-28','title':'Báo thị trường fixture','items':[]}
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'web')))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def route_req(route):
    u=route.request.url
    if u.startswith(base+'/api/insight/daily'):
        route.fulfill(json={'report':report,'history':[report],'dates':[report['date']],'revenue_editions':[{'date':d,'title':'Báo doanh thu','edition_kind':'revenue'}],'stale':False})
    elif u.startswith(base+'/api/insight/paper-sales'):
        route.fulfill(json=data)
    elif u.startswith(base+'/api/'):route.fulfill(json={})
    elif u.startswith(base):route.continue_()
    else:route.abort()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ['GAU_TEST_BROWSER'],headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,h in [(390,844),(375,667),(1280,900)]:
        page=browser.new_page(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,device_scale_factor=1,reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',route_req)
        page.goto(base+'/index.html?paper=revenue&issue='+d+'#bao',wait_until='domcontentloaded')
        page.evaluate("""() => {document.getElementById('workspace-panel').hidden=false;document.getElementById('workspace-paper').hidden=false;document.body.classList.add('workspace-open');window.dalgomPaper.open();}""")
        page.wait_for_selector('.rev-dash')
        assert page.locator('.rev-panel').first.locator('.rev-hero-value strong').inner_text()=='1.100.000đ'
        assert page.locator('.rev-panel').first.locator('.rev-cake-focus').inner_text().find('-3 chiếc')>=0
        assert page.locator('#paper-page').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
        # Toggle each real UI tab and expand the cake detail.
        page.locator('[data-rev-tab=groups]').click()
        assert page.locator('.rev-panel').nth(1).is_visible()
        assert page.locator('.rev-panel').nth(1).get_by_text('Croffle dừa',exact=True).is_visible()
        page.locator('[data-rev-tab=shifts]').click()
        assert page.locator('.rev-panel').nth(2).get_by_text('07:00–12:30',exact=True).count()>=1
        assert 'Số bánh theo ca chỉ có' in page.locator('.rev-panel').nth(2).inner_text()
        page.locator('[data-rev-tab=summary]').click()
        page.locator('.rev-panel').first.locator('.rev-cake-row summary').click()
        assert page.locator('.rev-panel').first.get_by_text('Croffle dừa',exact=True).is_visible()
        page.locator('.rev-panel').first.locator('.rev-cake-row summary').click()
        page.locator('#paper-page').evaluate('(el)=>el.scrollTop=0')
        page.screenshot(path=f'/tmp/revenue-dashboard-{w}.png')
        print(w,'PASS', 'errors:',errors[:2])
        page.close()
    browser.close()
server.shutdown()
