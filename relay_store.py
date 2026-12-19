"""Small single-owner Redis queue with atomic mutations and bounded retention."""
import json, secrets, time
from redis.exceptions import WatchError
from relay_core import ID, KINDS, Busy, WakeError, _clean, article

class RedisQueue:
    key='dalgom:gau-relay:v1'
    def __init__(self, redis, send, clock=time.time):
        self.redis,self.send,self.clock=redis,send,clock

    def _read(self, client):
        return json.loads(client.get(self.key) or '[]')

    def _change(self, callback):
        for _ in range(5):
            with self.redis.pipeline() as p:
                try:
                    p.watch(self.key)
                    now=self.clock(); rows=self._read(p)
                    rows=[r for r in rows if r['created']>now-30*86400]
                    for r in rows:
                        if r['state'] in ('waiting','working') and r['created']<=now-1800:
                            r.update(state='expired',updated=now)
                    out=callback(rows,now)
                    p.multi(); p.set(self.key,json.dumps(rows,ensure_ascii=False,separators=(',',':')))
                    p.execute()
                    return out
                except WatchError:
                    continue
        raise Busy()

    @staticmethod
    def _visible(r):
        return {k:r[k] for k in ('id','kind','question','state','created','updated','result')}

    def history(self):
        now=self.clock()
        return [self._visible(dict(r,state='expired') if r['state'] in ('waiting','working') and r['created']<=now-1800 else r)
                for r in reversed(self._read(self.redis)) if not r['test'] and r['created']>now-30*86400][:20]

    def enqueue(self,kind,question,request_key,test=False):
        if not isinstance(kind,str) or kind not in KINDS or not isinstance(request_key,str) or not ID.fullmatch(request_key):
            raise ValueError('request')
        question=_clean(question,2500,1 if kind=='chat' else 5)
        def put(rows,now):
            for r in rows:
                if r['request_key']==request_key:
                    if (r['kind'],r['question'],r['test'])!=(kind,question,test):
                        raise ValueError('duplicate')
                    return r,False
            if sum(not r['test'] and r['created']>now-3600 for r in rows)>=2:
                raise Busy()
            if sum(r['state'] in ('waiting','working') for r in rows)>=2:
                raise Busy()
            r=dict(id=secrets.token_hex(16),kind=kind,question=question,request_key=request_key,
                   state='waiting',created=now,updated=now,attempts=0,result=None,test=test)
            rows.append(r)
            if len(rows)>32:
                del rows[:-32]
            return r,True
        r,created=self._change(put)
        if created:
            try:
                self.send(r['id'])
            except WakeError:
                def failed(rows,now):
                    for row in rows:
                        if row['id']==r['id'] and row['state']=='waiting':
                            row.update(state='wake_failed',updated=now)
                self._change(failed)
        return self.status(r['id'])

    def status(self,job,only_test=False):
        if not isinstance(job,str) or not ID.fullmatch(job):return None
        return next((self._visible(r) for r in self._read(self.redis)
                     if r['id']==job and (not only_test or r['test'])),None)

    def claim(self,job):
        if not isinstance(job,str) or not ID.fullmatch(job):return None
        def take(rows,now):
            for r in rows:
                if r['id']==job and r['attempts']<2 and (r['state']=='waiting' or (r['state']=='working' and r['updated']<now-600)):
                    r.update(state='working',updated=now,attempts=r['attempts']+1)
                    claimed={k:r[k] for k in ('id','kind','question','created','attempts','test')}
                    if not r['test']:
                        earlier=[p for p in rows if not p['test'] and p['created']<r['created']
                                 and p['state']=='finished' and p.get('result')][-4:]
                        claimed['context']=[{'question':p['question'][:1200],'title':p['result']['title'],
                          'reply':p['result']['deck'][:700],
                          'detail':' '.join(x['text'] for x in p['result']['sections'])[:900]}
                          for p in earlier]
                    return claimed
        return self._change(take)

    def finish(self,job,attempt,result):
        if not isinstance(job,str) or not ID.fullmatch(job) or type(attempt) is not int:return False
        normalized=article(result)
        def save(rows,now):
            for r in rows:
                if r['id']==job and r['state']=='working' and r['attempts']==attempt:
                    r.update(state='finished',result=normalized,updated=now)
                    return True
            return False
        return self._change(save)

    def ready(self):
        return self.redis.get(self.key+':active')=='1'

    def activate(self,probe):
        result=self.status(probe,only_test=True)
        if not result or result['state']!='finished' or result['result']['title']!='Gấu: kiểm thử kết nối':
            return False
        return bool(self.redis.set(self.key+':active','1'))
