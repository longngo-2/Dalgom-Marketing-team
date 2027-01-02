"""Local-only browser integration using actual served inline paper code and a synthetic report.
No credentials, live sales or remote calls are used in this test.
"""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import functools,os,tempfile
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
EXE=os.environ.get('GAU_TEST_BROWSER')
PHOTO_PATH=Path(os.environ.get('GAU_TEST_PHOTO',str(ROOT/'web/bear-maskable.png')))
PHOTO=PHOTO_PATH.read_bytes()
PHOTO_MIME='image/jpeg' if PHOTO_PATH.suffix.lower() in ('.jpg','.jpeg') else 'image/png'
OUT=Path(os.environ.get('GAU_TEST_OUTPUT',tempfile.mkdtemp(prefix='gau-ui-test-')));OUT.mkdir(parents=True,exist_ok=True)
IMAGE='https://solushanoi.vn/img/solus2/san-vuon.webp'
URL='https://solushanoi.vn/ba-trieu/'
DATE='2026-12-28'
body='Không gian ba tầng gồm quầy bar, phòng khách, sân vườn và sân thượng. Giờ đóng cửa muộn hơn cơ sở Phố Huế, tạo thêm lựa chọn cho các cuộc hẹn buổi tối.'
def story(i,region='VN'):
    return {'market':region,'region':'Hà Nội' if region=='VN' else 'Hàn Quốc',
            'brand':'SOLUS','title':'SOLUS Bà Triệu mở cửa tới 3h sáng' if i==1 else f'Chuyên đề thử nghiệm {i}',
            'signal':'Cơ sở thứ hai của SOLUS tại 171 Bà Triệu chạy thử từ 23–31/12, mở 7h sáng đến 3h sáng hôm sau.',
            'why':body*3,'cons':'Chưa có dữ liệu thực về hiệu quả kinh doanh.',
            'sources':[{'url':URL+f'?test={i}','name':'Nguồn chính thức'},{'url':IMAGE,'name':'Ảnh SOLUS'}],
            'image':{'url':IMAGE,'source':IMAGE,'caption':'Sân vườn 171 Bà Triệu','credit':'SOLUS'}}
report={'version':1,'date':DATE,'title':'Báo kiểm thử giao diện','items':[story(i,'VN' if i<5 else 'INT') for i in range(1,9)],'editorial_desk':[{'title':'Góc đề xuất','sections':[{'title':'Thử nghiệm','text':'Ghi số ly thực tế.'}]}]}
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'web')))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def route_request(route):
    u=route.request.url
    if u.startswith(base+'/api/insight/daily'):
        route.fulfill(json={'report':report,'history':[report],'dates':[DATE],'revenue_editions':[{'date':'2026-12-27','title':'Báo cáo doanh thu đã chốt','weekly':True}],'stale':False})
    elif u.startswith(base+'/api/insight/paper-sales'):
        route.fulfill(json={'weekly_comparison':{'label':'Kỳ kiểm thử','current':{'start':'2026-12-21','end':'2026-12-27','missing':['2026-12-23']},'reference':{'start':'2026-12-14','end':'2026-12-20','missing':['2026-12-19']}},'snapshot':'2026-12-27'})
    elif u.startswith(base+'/api/'):
        route.fulfill(json={})
    elif u==IMAGE: route.fulfill(body=PHOTO,content_type=PHOTO_MIME)
    elif u.startswith(base): route.continue_()
    else: route.abort()
def open_fixture(page, query=''):
    page.route('**/*',route_request)
    page.goto(base+'/index.html'+query+'#bao',wait_until='domcontentloaded')
    page.evaluate("""() => {
      document.getElementById('workspace-panel').hidden=false;
      document.getElementById('workspace-paper').hidden=false;
      document.body.classList.add('workspace-open');
      window.dalgomPaper.open();
    }""")
    page.wait_for_selector('#paper-book:not([hidden])')
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],**({'executable_path':EXE} if EXE else {}))
    mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
    open_fixture(mobile)
    assert mobile.locator('#workspace-paper').evaluate("(x)=>x.classList.contains('paper-mobile')")
    assert mobile.locator('.paper-mag-list-item').count()>=8
    mobile.locator('.paper-mag-list-item').first.click()
    mobile.wait_for_selector('.paper-mag-hero.has-photo')
    assert mobile.locator('.paper-mag-title').inner_text()=='SOLUS Bà Triệu mở cửa tới 3h sáng'
    assert mobile.locator('.paper-mag-image').evaluate('(x)=>x.complete&&x.naturalWidth>0')
    assert mobile.locator('#paper-page').evaluate('(el)=>el.scrollHeight>el.clientHeight')
    assert mobile.locator('.paper-leaf-flow').count()==0
    assert mobile.locator('.paper-turn').count()==0
    mobile.screenshot(path=str(OUT/'mobile-story.png'))
    mobile.locator('#paper-page').evaluate('(el)=>el.scrollTop=300')
    assert mobile.locator('#paper-page').evaluate('(el)=>el.scrollTop')>0
    before=mobile.locator('#paper-page').evaluate('(el)=>el.scrollTop')
    print('before viewport change',mobile.evaluate('({w:innerWidth,cw:document.documentElement.clientWidth,vh:visualViewport.height,top:document.querySelector("#paper-page").scrollTop,client:document.querySelector("#paper-page").clientHeight,content:document.querySelector("#paper-page").scrollHeight})'),flush=True)
    mobile.set_viewport_size({'width':390,'height':730})
    mobile.wait_for_timeout(220)
    print('after viewport change',mobile.evaluate('({w:innerWidth,cw:document.documentElement.clientWidth,vh:visualViewport.height,top:document.querySelector("#paper-page").scrollTop,client:document.querySelector("#paper-page").clientHeight,content:document.querySelector("#paper-page").scrollHeight})'),flush=True)
    assert abs(mobile.locator('#paper-page').evaluate('(el)=>el.scrollTop')-before)<=1, 'browser chrome resize must not reset article position'
    assert mobile.evaluate('window.scrollY===0 && document.documentElement.classList.contains("paper-viewport-locked")')
    bounds=mobile.locator('#workspace-panel').bounding_box()
    assert abs(bounds['y'])<=1 and abs(bounds['height']-730)<=2, bounds
    mobile.evaluate('window.scrollTo(0,300)')
    mobile.wait_for_timeout(80)
    assert mobile.evaluate('window.scrollY===0')
    mobile.set_viewport_size({'width':390,'height':844})
    mobile.wait_for_timeout(180)
    assert mobile.locator('#paper-page').evaluate('(el)=>el.scrollTop')==before
    mobile.locator('#paper-next').click()
    assert mobile.locator('.paper-mag-title').inner_text()=='Chuyên đề thử nghiệm 2'
    assert mobile.locator('#paper-page').evaluate('(el)=>el.scrollTop')==0
    # horizontal touch (synthetic pointer events, same path as phone).
    mobile.locator('#paper-book').evaluate("""el=>{for(const [type,x] of [['pointerdown',340],['pointermove',251],['pointerup',200]])el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,isPrimary:true,button:0,clientX:x,clientY:290}));}""")
    assert mobile.locator('.paper-mag-title').inner_text()=='Chuyên đề thử nghiệm 3'
    mobile.locator('#paper-prev').click()
    assert mobile.locator('.paper-mag-title').inner_text()=='Chuyên đề thử nghiệm 2'
    cdp=mobile.context.new_cdp_session(mobile)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':335,'y':300}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':205,'y':300}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    mobile.wait_for_function("document.querySelector('.paper-mag-title')?.textContent==='Chuyên đề thử nghiệm 3'")
    mobile.locator('#return-island').click()
    assert mobile.locator('.paper-mag-list-item').count()>=8
    mobile.locator('.paper-mag-list-item').first.click()
    mobile.locator('.paper-mag-index').click()
    assert mobile.locator('.paper-mag-list-item').count()>=8
    mobile.screenshot(path=str(OUT/'mobile-index.png'))
    narrow=browser.new_page(viewport={'width':375,'height':667},is_mobile=True,has_touch=True,device_scale_factor=2)
    open_fixture(narrow,'?paper=weekly&issue=2026-12-27')
    narrow.wait_for_function("document.querySelector('#paper-page').textContent.toLowerCase().includes('tuần')")
    assert narrow.locator('#paper-page').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
    narrow.screenshot(path=str(OUT/'mobile-weekly.png'))
    desktop=browser.new_page(viewport={'width':1280,'height':900},has_touch=False,device_scale_factor=1,reduced_motion='reduce')
    open_fixture(desktop)
    assert not desktop.locator('#workspace-paper').evaluate("(x)=>x.classList.contains('paper-mobile')")
    assert not desktop.evaluate('document.documentElement.classList.contains("paper-viewport-locked")')
    assert desktop.locator('.paper-mast').count()>0
    desktop.locator('#paper-next').click()
    assert desktop.locator('.paper-spread-lead').count()==1 and desktop.locator('.paper-spread-side').count()==1
    desktop.screenshot(path=str(OUT/'desktop-spread.png'))
    print('PASS mobile index, photo, scrolling, swipe, next/prev, desktop spreads; served inline script.')
    browser.close()
server.shutdown()
