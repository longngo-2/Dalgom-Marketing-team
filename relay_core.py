"""Private Gấu article requests. No application data is sent to the wake channel."""
from contextlib import contextmanager
from dataclasses import dataclass
import http.client
import json
import re
import secrets
import sqlite3
import time
from urllib.parse import urlsplit

KINDS = frozenset(('market','sales','chat'))
ID = re.compile(r'[a-f0-9]{32}\Z')
REPO = re.compile(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\Z')
LABEL = 'GAU-PAPER-REQUEST-V1 '
PENDING_MAX = 4

class Busy(Exception): pass
class WakeError(Exception): pass

def _clean(text, limit, minimum=1):
    if not isinstance(text, str):
        raise ValueError('text')
    text=text.strip()
    if not minimum<=len(text)<=limit or '\x00' in text:
        raise ValueError('length')
    return text

def article(value):
    if not isinstance(value,dict):
        raise ValueError('article')
    title=_clean(value.get('title'),180)
    deck=_clean(value.get('deck'),700)
    mode='chat' if value.get('mode')=='chat' else 'article'
    sections=value.get('sections')
    if not isinstance(sections,list) or not (0 if mode=='chat' else 1)<=len(sections)<=8:
        raise ValueError('sections')
    clean_sections=[{'heading':_clean(x.get('heading'),130),'text':_clean(x.get('text'),2200)}
        for x in sections if isinstance(x,dict)]
    if len(clean_sections)!=len(sections):
        raise ValueError('sections')
    links=value.get('sources',[])
    if not isinstance(links,list) or len(links)>10:
        raise ValueError('links')
    clean_links=[]
    for link in links:
        if not isinstance(link,dict):
            raise ValueError('link')
        url=_clean(link.get('url'),1500); parsed=urlsplit(url)
        if parsed.scheme!='https' or not parsed.hostname or parsed.username is not None or parsed.password is not None:
            raise ValueError('source protocol')
        clean_links.append({'url':url,'label':_clean(link.get('label'),100)})
    return {'mode':mode,'title':title,'deck':deck,'sections':clean_sections,'sources':clean_links}

@dataclass(frozen=True)
class GitHubWake:
    repo: str
    pull: int
    token: str
    public_id: int = 0

    def send(self, job):
        if not ID.fullmatch(job) or not REPO.fullmatch(self.repo) or type(self.pull) is not int or self.pull<1 or not self.token:
            raise WakeError('Invalid wake configuration.')
        path='/repos/'+self.repo
        headers={'User-Agent':'dalgom-coffee-app','Authorization':'Bearer '+self.token,
                 'Accept':'application/vnd.github+json','Content-Type':'application/json'}
        conn=http.client.HTTPSConnection('api.github.com',timeout=7)
        try:
            conn.request('GET',path,headers=headers)
            reply=conn.getresponse()
            if reply.status!=200:
                raise WakeError('Private repository unavailable.')
            meta=json.loads(reply.read(100_000))
            if (meta.get('full_name','').casefold()!=self.repo.casefold()
                or (self.public_id and (meta.get('id')!=self.public_id or meta.get('private') is not False))
                or (not self.public_id and meta.get('private') is not True)):
                raise WakeError('Private repository not verified.')
            if self.public_id:
                conn.request('GET',path+'/issues/'+str(self.pull),headers=headers)
                lock_reply=conn.getresponse()
                if lock_reply.status!=200:
                    raise WakeError('Signal conversation unavailable.')
                issue=json.loads(lock_reply.read(100_000))
                if issue.get('locked') is not True or 'pull_request' not in issue:
                    raise WakeError('Signal conversation not locked.')
            conn.request('POST',path+'/issues/'+str(self.pull)+'/comments',
                         body=json.dumps({'body':LABEL+job}),headers=headers)
            reply=conn.getresponse()
            if reply.status!=201:
                raise WakeError('Wake signal did not send.')
            reply.read(100_000)
        except (OSError,ValueError,http.client.HTTPException):
            raise WakeError('Wake channel unavailable.') from None
        finally:
            conn.close()

class Queue:
    def __init__(self,path,send,clock=time.time):
        self.path=path
        self.send=send
        self.clock=clock
        with self.db() as db:
            db.execute('''CREATE TABLE IF NOT EXISTS paper_jobs(
                id TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL,
                kind TEXT NOT NULL, question TEXT NOT NULL, state TEXT NOT NULL,
                created REAL NOT NULL, updated REAL NOT NULL, result TEXT,
                attempts INTEGER NOT NULL DEFAULT 0)''')
    @contextmanager
    def db(self):
        d=sqlite3.connect(self.path,timeout=3);d.row_factory=sqlite3.Row
        try:
            with d: yield d
        finally:
            d.close()
    def enqueue(self,kind,question,request_key):
        if kind not in KINDS or not isinstance(request_key,str) or not ID.fullmatch(request_key):
            raise ValueError('request')
        question=_clean(question,2500,5)
        now=self.clock()
        with self.db() as d:
            d.execute('BEGIN IMMEDIATE')
            d.execute("DELETE FROM paper_jobs WHERE updated < ?",(now-30*86400,))
            d.execute("UPDATE paper_jobs SET state='expired',updated=? WHERE state IN ('waiting','working') AND updated < ?",(now,now-1800))
            old=d.execute('SELECT id,kind,question,state FROM paper_jobs WHERE request_key=?',(request_key,)).fetchone()
            if old:
                if (kind,question)!=(old['kind'],old['question']):
                    raise ValueError('request already used')
                return self.visible(old['id'])
            active=d.execute("SELECT count(*) FROM paper_jobs WHERE state IN ('waiting','working')").fetchone()[0]
            if active>=PENDING_MAX:
                raise Busy()
            job=secrets.token_hex(16)
            d.execute('INSERT INTO paper_jobs VALUES(?,?,?,?,?,?,?,NULL,0)',(job,request_key,kind,question,'waiting',now,now))
        try:
            self.send(job)
        except WakeError:
            with self.db() as d:
                d.execute("UPDATE paper_jobs SET state='wake_failed',updated=? WHERE id=? AND state='waiting'",(self.clock(),job))
        return self.visible(job)
    def visible(self,job):
        if not isinstance(job,str) or not ID.fullmatch(job): return None
        with self.db() as d:
            r=d.execute('SELECT id,kind,question,state,created,updated,result FROM paper_jobs WHERE id=?',(job,)).fetchone()
            if not r: return None
            a=dict(r);a['result']=json.loads(a['result']) if a['result'] else None
            return a
    def claim(self,job):
        if not isinstance(job,str) or not ID.fullmatch(job): return None
        now=self.clock()
        with self.db() as d:
            d.execute('BEGIN IMMEDIATE')
            updated=d.execute("UPDATE paper_jobs SET state='working',updated=?,attempts=attempts+1 WHERE id=? AND (state IN ('waiting','wake_failed') OR (state='working' AND updated < ?)) AND attempts<2 AND created > ?",(now,job,now-600,now-1800))
            if not updated.rowcount: return None
            return dict(d.execute('SELECT id,kind,question,created,attempts FROM paper_jobs WHERE id=?',(job,)).fetchone())
    def finish(self,job,attempt,result):
        if not isinstance(job,str) or not ID.fullmatch(job) or type(attempt) is not int:
            return False
        normalized=article(result)
        with self.db() as d:
            matched=d.execute("UPDATE paper_jobs SET result=?,state='finished',updated=? WHERE id=? AND state='working' AND attempts=?",
              (json.dumps(normalized,ensure_ascii=False,separators=(',',':')),self.clock(),job,attempt))
            return matched.rowcount==1
