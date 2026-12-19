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
