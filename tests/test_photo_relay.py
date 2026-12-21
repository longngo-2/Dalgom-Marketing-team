import io
import unittest
from types import SimpleNamespace

from flask import Flask, session
from PIL import Image

from photo_relay import PhotoJobs, create_photo_blueprint, normalize_image

class Memory:
    def __init__(self):
        self.lists, self.hashes = {}, {}
    def pipeline(self): return self
    def __enter__(self): return self
    def __exit__(self,*a): pass
    def watch(self,*a): pass
    def multi(self): pass
    def execute(self): pass
    def ping(self): return True
    def expire(self,*a): pass
    def hget(self,k,n): return self.hashes.get(k,{}).get(n)
    def hset(self,k,mapping): self.hashes.setdefault(k,{}).update(mapping)
    def lrange(self,k,a,b): return self.lists.get(k,[])[a:None if b==-1 else b+1]
    def lpush(self,k,v): self.lists.setdefault(k,[]).insert(0,v)
    def ltrim(self,k,a,b): self.lists[k]=self.lists[k][a:b+1]
    def delete(self,k): self.hashes.pop(k,None)


def png():
    f=io.BytesIO();Image.new('RGB',(90,90),'green').save(f,'PNG');f.seek(0);return f


class PhotoRelayTest(unittest.TestCase):
    def setUp(self):
        self.wake=[]
        self.queue=PhotoJobs(Memory(),self.wake.append)
        app=Flask(__name__)
        app.secret_key='local fixture'
        self.client=app.test_client()
        self.owner={'X-CSRF-Token':'local'}
        self.worker={'Authorization':'Bearer '+'a'*64}
        app.register_blueprint(create_photo_blueprint(self.queue,'a'*64,
            lambda: self.owner['X-CSRF-Token']==__import__('flask').request.headers.get('X-CSRF-Token')))
        self.root='/api/photo-jobs/'

    def sign_in(self):
        with self.client.session_transaction() as s:s.update(ok=True,csrf='local')

    def test_signed_owner_and_worker_round_trip_keep_sources_separate(self):
        c=self.client; p=self.root
        self.assertEqual(c.get(p).status_code,401)
        self.assertEqual(c.get(p+'worker/check').status_code,404)
        self.assertEqual(c.get(p+'worker/check',headers=self.worker).status_code,204)
        self.sign_in()
        self.assertEqual(c.post(p,data={}).status_code,403)
        new=c.post(p,headers=self.owner,data={'product':(png(),'cup.png'),'template':(png(),'template.png'),
            'request_id':'b'*32,'prompt':'Chỉ đổi chữ.'})
        self.assertEqual(new.status_code,202)
        j=new.get_json()['id']; self.assertEqual(self.wake,[j])
        self.assertEqual(c.post(p+'worker/'+j+'/claim').status_code,404)
        claim=c.post(p+'worker/'+j+'/claim',headers=self.worker).get_json()
        self.assertEqual(set(claim['assets']),{'product','template'})
        self.assertEqual(c.post(p+'worker/'+j+'/claim',headers=self.worker).status_code,409)
        for a in claim['assets']:
            f=c.get(p+'worker/'+j+'/asset/'+a,headers=self.worker)
            self.assertEqual((f.status_code,f.mimetype),(200,'image/jpeg'))
        self.assertEqual(c.post(p+'worker/'+j+'/finish',headers=self.worker,data={'attempt':'9','result':(png(),'wrong.png')}).status_code,409)
        final=c.post(p+'worker/'+j+'/finish',headers=self.worker,data={'attempt':str(claim['attempt']),
            'result':(png(),'poster.png')})
        self.assertEqual(final.status_code,204)
        self.assertEqual(c.get(p).get_json()['items'][0]['state'],'done')
        h=c.get(p+j+'/asset/result');self.assertEqual(h.status_code,200);self.assertIn('no-store',h.headers['Cache-Control'])
        follow=c.post(p,headers=self.owner,data={'parent':j,'request_id':'d'*32,'prompt':'Bớt cà phê.'})
        self.assertEqual(follow.status_code,202)
        self.assertEqual(self.queue.load(follow.get_json()['id'],'product'),self.queue.load(j,'result'))

    def test_bad_asset_is_rejected(self):
        with self.assertRaises(ValueError):
            normalize_image(SimpleNamespace(stream=io.BytesIO(b'<script>not an image</script>')))
