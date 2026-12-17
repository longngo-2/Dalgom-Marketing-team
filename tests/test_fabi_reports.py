import base64
import json
import os
import unittest
from unittest.mock import patch
import zlib
import app


def encoded(data):
    return base64.b64encode(zlib.compress(json.dumps(data).encode())).decode()


class FabiTest(unittest.TestCase):
    def setUp(self):
        self.data={"version":2, "catalog":{"T":["Trà ngon","Trà"]},"hours":[],
            "days":{f"2026-01-{i:02}":{"p":{"T":[i,i*5000,i*5000]},"s":[i*5000,1]} for i in range(1,15)}}
        env=patch.dict(os.environ,APP_PASSWORD="mock",FABI_REPORTS_V1=encoded(self.data))
        env.start()
        self.addCleanup(env.stop)
        self.client=app.app.test_client()
        self.assertEqual(self.client.get('/api/insight/fabi').status_code,401)
        self.client.post('/login',data=dict(password='mock'))
        self.csrf={'X-CSRF-Token':self.client.get('/api/status').json['csrf']}

    def ask(self,q,role='so'):
        return self.client.post('/api/agents/ask',json=dict(role=role,question=q),headers=self.csrf)

    @patch('app.agent_generate')
    def test_quick(self,model):
        d=self.client.get('/api/insight/fabi').json
        self.assertEqual(d['current']['net'],385000)
        self.assertEqual(d['previous']['items'][0]['qty'],28)
        self.assertEqual(d['current']['orders'],7)
        reply=self.ask('Tóm tắt FABi').json
        self.assertTrue(reply['local'])
        self.assertIn('385.000đ',reply['answer'])
        model.assert_not_called()

    @patch('app.agent_generate',return_value='OK')
    def test_explicit_context_only(self,model):
        self.assertEqual(self.ask('Dựa vào FABi chọn món quay','team').status_code,200)
        self.assertIn('Trà ngon',model.call_args.args[2])
        self.assertEqual(self.ask('Viết bài vui về mưa','viet').status_code,200)
        self.assertNotIn('Trà ngon',model.call_args.args[2])

    def test_mismatch(self):
        self.data['days']['2026-01-01']['s'][0]=5001
        with patch.dict(os.environ,FABI_REPORTS_V1=encoded(self.data)):
            self.assertEqual(self.client.get('/api/insight/fabi').status_code,503)

    def test_gap(self):
        del self.data['days']['2026-01-11']
        with patch.dict(os.environ,FABI_REPORTS_V1=encoded(self.data)):
            self.assertIsNone(self.client.get('/api/insight/fabi').json['current'])
            self.assertIn('Chưa đủ',self.ask('FABi').json['answer'])
