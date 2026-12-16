import base64
import json
import os
import unittest
import zlib
from unittest.mock import patch
import app

class ResearchTest(unittest.TestCase):
    def test_history_keeps_analysis(self):
        entry = dict(version=1, date='2026-12-01', items=[dict(title='test', pros='detail')]*40,
                     overlaps=[dict(title='test')], behavior=[], plan=['plan'])
        result = app._compact_report(entry)
        self.assertEqual(len(result['items']), 40)
        self.assertEqual(result['items'][-1]['pros'], 'detail')
        self.assertEqual(result['plan'], ['plan'])
        self.assertEqual(result['overlaps'], entry['overlaps'])

    def test_sales_private_and_reconciled(self):
        def encoded(amount):
            obj = dict(version=1, total=[100], products=[['a', 'g', 1, amount]])
            return base64.b64encode(zlib.compress(json.dumps(obj).encode())).decode()
        with patch.dict(os.environ, APP_PASSWORD='test', INSIGHT_SALES_V1=encoded(100)):
            client = app.app.test_client()
            route = '/api/insight/sales'
            self.assertEqual(client.get(route).status_code, 401)
            with client.session_transaction() as s:
                s['ok'] = True
            self.assertEqual(client.get(route).get_json()['total'], [100])
            os.environ['INSIGHT_SALES_V1'] = encoded(99)
            self.assertEqual(client.get(route).status_code, 503)
