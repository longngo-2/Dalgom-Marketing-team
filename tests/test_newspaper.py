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

    def test_login_and_page_route(self):
        with patch.dict('os.environ',APP_PASSWORD='fixture'):
            client=app.app.test_client()
            url='/api/insight/paper-sales?issue=2026-12-18'
            self.assertEqual(client.get(url).status_code,401)
            client.post('/login',data={'password':'fixture'})
            self.assertIn(b'href="#bao"',client.get('/').data)
            self.assertEqual(client.get('/paper.js').status_code,200)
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
