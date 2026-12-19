import json
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

import app
import paper_push as p

KEY = p.urlsafe_b64encode(ec.generate_private_key(ec.SECP256R1()).private_bytes(
    serialization.Encoding.DER, serialization.PrivateFormat.PKCS8,
    serialization.NoEncryption())).decode().rstrip('=')
SUB = {
    'endpoint':'https://web.push.apple.com/abc_DE-f9',
    'keys': {'auth':p.urlsafe_b64encode(b'a'*16).decode().rstrip('='),
             'p256dh':p.public_key(KEY)}
}
class KV:
    def __init__(self):
        self.h = {}
        self.s = {}
    def set(self,key,val,ex=None,nx=False):
        if nx and key in self.s:return None
        self.s[key]=val;return True
    def hget(self,k,x):return self.h.get(k,{}).get(x)
    def hlen(self,k):return len(self.h.get(k,{}))
    def hset(self,k,x,val):self.h.setdefault(k,{})[x]=val
    def hdel(self,k,x):return self.h.setdefault(k,{}).pop(x,None)
    def hgetall(self,k):return dict(self.h.get(k,{}))

class TestPush(unittest.TestCase):
    def test_endpoint_boundaries(self):
        self.assertEqual(p.validate_sub(SUB),SUB)
        for ep in ('http://web.push.apple.com/a','https://web.push.apple.com.example.org/a',
                   'https://localhost/a','https://web.push.apple.com:443/a',
                   'https://web.push.apple.com/a?redirect=b','https://web.push.apple.com/../x'):
            with self.assertRaises(ValueError):
                p.validate_sub({**SUB,'endpoint':ep})
    def test_notifications_dedup_and_paths(self):
        db=KV(); sent=[]
        jobs=p._IdempotentPush(db,KEY,lambda **kw:sent.append(kw))
        subs={'fake-id':json.dumps({'sub':SUB,'enrolled':'2026-12-19',
                                   'when_from':{'paper':'2026-12-20','sales':'2026-12-19'}})}
        for _ in range(2):
            jobs.do('2026-12-20',{'paper':'2026-12-20','sales':'2026-12-19'},subs)
        self.assertEqual([json.loads(x['data'])['url'] for x in sent],['/#bao','/?paper=revenue#bao'])
        self.assertNotIn('net', str([x['data'] for x in sent]))
    def test_enrollment_requires_login_and_csrf(self):
        db=KV()
        with patch.object(p,'_store',return_value=(db,KEY)),patch.dict('os.environ',{'APP_PASSWORD':'xyz'}),patch.object(p,'_load_market',return_value=None),patch.object(p,'_load_sales',return_value=None):
            client=app.app.test_client()
            self.assertEqual(client.post('/api/insight/push-subscription',json=SUB).status_code,401)
            client.post('/login',data={'password':'xyz'})
            cfg=client.get('/api/insight/push-config').json
            self.assertTrue(cfg['enabled'])
            self.assertEqual(cfg['public_key'],SUB['keys']['p256dh'])
            self.assertEqual(client.post('/api/insight/push-subscription',json=SUB).status_code,403)
            headers={'X-CSRF-Token':cfg['csrf']}
            self.assertEqual(client.post('/api/insight/push-subscription',json=SUB,headers=headers).status_code,200)
            self.assertEqual(db.hlen(p.SUBS),1)
            self.assertEqual(client.delete('/api/insight/push-subscription',json={'endpoint':SUB['endpoint']},headers=headers).status_code,200)
            self.assertEqual(db.hlen(p.SUBS),0)
    def test_public_check_no_payload_and_no_private_output(self):
        with patch.object(p,'_store',return_value=(KV(),KEY)):
            c=app.app.test_client()
            header={'X-Gau-Paper-Check':'1'}
            self.assertEqual(c.post('/api/insight/push-check').status_code,400)
            self.assertEqual(c.post('/api/insight/push-check',json={'title':'fake'},headers=header).status_code,400)
            r=c.post('/api/insight/push-check',headers=header)
            self.assertEqual((r.status_code,r.data),(204,b''))
