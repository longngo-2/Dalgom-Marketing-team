from datetime import date, timedelta
import unittest
from unittest.mock import patch
import app
from fabi_reports import paper


class NewspaperTest(unittest.TestCase):
    def test_week_and_gaps(self):
        monday = date(2026,12,21)
        keys = [(monday - timedelta(days=n)).isoformat() for n in range(1,15)]
        days = {key:{'s':[100,1],'p':{'T':[1,100,100]}} for key in keys}
        ledger = dict(days=days, catalog={'T':['Trà','Trà']})
        x = paper(ledger,monday)
        self.assertEqual((x['weekly']['start'],x['weekly']['end']), ('2026-12-14','2026-12-20'))
        self.assertEqual((x['previous']['start'],x['previous']['end']), ('2026-12-07','2026-12-13'))
        self.assertEqual(x['weekly']['net'],700)
        self.assertEqual(x['daily']['orders'],1)
        del days['2026-12-20']
        x = paper(ledger,monday)
        self.assertEqual(x['snapshot'],'2026-12-19')
        self.assertEqual(x['weekly']['missing'],['2026-12-20'])
        self.assertNotIn('net',x['weekly'])

    def test_owner_art_stays_behind_sign_in(self):
        import base64
        import io
        from PIL import Image
        buf=io.BytesIO()
        Image.new('RGB',(2,2),'white').save(buf,'WEBP')
        image=buf.getvalue()
        with patch.dict('os.environ',APP_PASSWORD='fixture',PAPER_LAUNCH_ICON_V1=base64.b64encode(image).decode()):
            c=app.app.test_client()
            self.assertEqual(c.get('/paper-launch-icon.webp').status_code,302)
            c.post('/login',data={'password':'fixture'})
            with c.get('/paper-launch-icon.webp') as r:
                self.assertEqual(r.status_code,200)
                self.assertEqual(r.content_type,'image/webp')
                self.assertEqual(r.data,image)
                self.assertEqual(r.headers['Cache-Control'],'no-store')
            with patch.dict('os.environ',PAPER_LAUNCH_ICON_V1='no image'):
                self.assertEqual(c.get('/paper-launch-icon.webp').status_code,404)

    def test_login_and_page_route(self):
        with patch.dict('os.environ',APP_PASSWORD='fixture'):
            client=app.app.test_client()
            url='/api/insight/paper-sales?issue=2026-12-18'
            self.assertEqual(client.get(url).status_code,401)
            client.post('/login',data={'password':'fixture'})
            self.assertIn(b'href="#bao"',client.get('/').data)
            self.assertEqual(client.get('/paper.js').status_code,200)
            with client.get('/paper-serif.woff2') as font:
                self.assertEqual(font.status_code,200)
                self.assertTrue(font.data.startswith(b'wOF2'))
            with patch('fabi_reports.load',return_value=None):
                self.assertEqual(client.get(url).json['daily']['missing'],['2026-12-17'])
                self.assertEqual(client.get('/api/insight/paper-sales?issue=oops').status_code,400)


class DailyPaperSlotsTest(unittest.TestCase):
    def test_merge_only_valid_closed_reconciled_slot(self):
        import json
        issue = date(2026,12,19)
        key = date(2026,12,18)
        slot = f'FABI_PAPER_DAY_{key.toordinal()%42:02d}'
        report = dict(date=key.isoformat(),net=100,orders=2,items=[['SKU','Trà',3,100]])
        with patch.dict('os.environ',{slot:json.dumps(report)}):
            x=paper(None,issue)
            self.assertEqual((x['daily']['net'],x['daily']['orders']), (100,2))
            self.assertEqual(x['daily']['items'][0]['name'],'Trà')
        report['net']=102
        with patch.dict('os.environ',{slot:json.dumps(report)}):
            self.assertEqual(paper(None,issue)['daily']['missing'],[key.isoformat()])
        report.update(date=issue.isoformat(),net=100)
        with patch.dict('os.environ',{slot:json.dumps(report)}):
            self.assertEqual(paper(None,issue)['daily']['missing'],[key.isoformat()])


class BookEntryTest(unittest.TestCase):
    def test_launcher_outside_workspace_dock_and_dates_only(self):
        with patch.dict('os.environ',APP_PASSWORD='fixture'):
            client=app.app.test_client()
            self.assertEqual(client.get('/api/insight/daily?dates=1').status_code,401)
            client.post('/login',data={'password':'fixture'})
            with client.get('/') as page:
                html=page.get_data(as_text=True)
                dock=html.split('<nav id="workspace-nav"',1)[1].split('</nav>',1)[0]
                self.assertNotIn('href="#bao"',dock)
                self.assertIn('id="paper-launch" href="#bao"',html)
            with patch.dict(app._daily_cache,report={'date':'2026-12-19'},busy=True), patch.dict(app._archive,{'2026-12-18':{}},clear=True):
                self.assertEqual(client.get('/api/insight/daily?dates=1').json,{'dates':['2026-12-19','2026-12-18']})


class PeriodAnalysisTest(unittest.TestCase):
    def dataset(self):
        issue=date(2026,12,19)
        days={}
        for n in range(1,95):
            d=issue-timedelta(days=n)
            qty=12 if n<=7 else 5
            orders=30 if n<=7 else 25
            net=360000 if n<=7 else 250000
            days[d.isoformat()]={"s":[net,orders],"p":{"MC01":[qty,net,net]}}
        return issue,{"days":days,"catalog":{"MC01":["Matcha latte","Matcha"]}}

    def test_equal_windows_and_newest_sales_source(self):
        issue,ledger=self.dataset()
        s=paper(ledger,issue)
        self.assertEqual(s['same_weekday']['reference']['end'],'2026-12-11')
        self.assertEqual(s['same_weekday']['delta']['net'],110000)
        rolling, w, m1, m2=s["comparisons"]
        self.assertEqual((rolling['current']['start'],rolling['reference']['start']),('2026-12-12','2026-12-05'))
        self.assertEqual(rolling['delta']['net_pct'],44)
        self.assertEqual(rolling['delta']['volume']+rolling['delta']['basket'],rolling['delta']['net'])
        self.assertEqual(rolling['gains'][0]['name'],'Matcha latte')
        self.assertEqual((rolling['gains'][0]['old_rate'],rolling['gains'][0]['this_rate']),(20,40))
        self.assertEqual((w['current']['start'],w['current']['end']),('2026-12-07','2026-12-13'))
        self.assertEqual(m1['reference']['end'],'2026-11-18')
        self.assertEqual(m2['reference']['end'],'2026-10-18')
        self.assertNotIn('products',rolling['current'])

    def test_no_delta_on_missing_and_clip_month(self):
        issue,ledger=self.dataset()
        del ledger['days']['2026-12-11']
        r=paper(ledger,issue)
        self.assertNotIn('delta',r['same_weekday'])
        self.assertNotIn('delta',r['comparisons'][0])
        v=paper(None,date(2026,4,1))["comparisons"][2]
        self.assertEqual((v['current']['end'],v['reference']['end']),('2026-03-28','2026-02-28'))


class MonthlyA01HistoryTest(unittest.TestCase):
    def test_a01_fills_comparable_month_without_fabricating_b04(self):
        import json
        from datetime import date,timedelta
        issue=date(2026,12,19)
        days={(date(2026,10,1)+timedelta(days=i)).isoformat():[100,2] for i in range(79)}
        days["2026-12-18"]=[200,3]
        key="FABI_PAPER_A01_HISTORY_V1"
        with patch.dict('os.environ',{key:json.dumps(dict(version=1,shop='dalgom coffee',days=days))}):
            o=paper(None,issue)
            self.assertEqual(o["coverage_start"],"2026-10-01")
            self.assertEqual(o["daily"]["net"],200)
            self.assertFalse(o["comparisons"][2]["product_complete"])
            self.assertEqual(o["comparisons"][2]["delta"]["net"],100)
            self.assertEqual(o["comparisons"][2]["gains"],[])


class IntradayPaperTest(unittest.TestCase):
    def test_reconciled_intraday_is_private_separate_and_edition_scoped(self):
        import json
        snapshot=dict(date='2026-12-19',at='21:30',net=300,orders=3,qty=4,groups=[['Trà',4,300]])
        url='/api/insight/paper-sales?issue=2026-12-19'
        with patch.dict('os.environ',APP_PASSWORD='fixture',FABI_PAPER_INTRADAY_V1=json.dumps(snapshot)), patch('fabi_reports.load',return_value=None):
            c=app.app.test_client()
            self.assertEqual(c.get(url).status_code,401)
            c.post('/login',data={'password':'fixture'})
            payload=c.get(url).json
            self.assertEqual(payload['intraday'],snapshot)
            self.assertNotIn('net',payload['daily'])
            self.assertNotIn('intraday',c.get('/api/insight/paper-sales?issue=2026-12-18').json)
            snapshot['net']=310
            with patch.dict('os.environ',FABI_PAPER_INTRADAY_V1=json.dumps(snapshot)):
                self.assertNotIn('intraday',c.get(url).json)
