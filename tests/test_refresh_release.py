import json
import time
import unittest
from datetime import date
from unittest.mock import patch
import app
import fabi_reports
import paper_push as push
from test_paper_push import KV, KEY, SUB

class RefreshReleaseTests(unittest.TestCase):
    def test_manual_refresh_waits_for_new_issue(self):
        old={'date':'2026-12-21','version':1,'items':[]}
        new={'date':'2026-12-22','version':1,'items':[]}
        def fetch():
            with app._daily_lock:
                app._daily_cache.update(report=new,busy=False,checked=time.monotonic(),error=None)
            app._daily_ready.set()
        before=app._daily_cache.copy()
        try:
            with patch.dict('os.environ',APP_PASSWORD='test-fixture'),patch.object(app,'_pull_daily',fetch):
                c=app.app.test_client()
                self.assertEqual(c.get('/api/insight/daily?refresh=1').status_code,401)
                c.post('/login',data={'password':'test-fixture'})
                app._daily_cache.update(report=old,busy=False,checked=time.monotonic()-30)
                r=c.get('/api/insight/daily?refresh=1')
                self.assertEqual(r.json['report']['date'],new['date'])
                self.assertEqual(c.get('/pull-refresh.js').status_code,200)
        finally:
            app._daily_cache.update(before)
            app._daily_ready.set()

    def test_update_push_excludes_old_worker_and_dedups(self):
        db=KV();sent=[];jobs=push._IdempotentPush(db,KEY,lambda **kw:sent.append(kw))
        sha='a'*40
        def sub(ready,baseline='b'*40):
            return json.dumps({'sub':SUB,'enrolled':'2026-12-21','update_ready':ready,'release_baseline':baseline})
        subs={'old':sub(False),'new':sub(True),'already':sub(True,sha)}
        for _ in range(2):jobs.do('2026-12-22',{'update':sha},subs)
        self.assertEqual(len(sent),1)
        self.assertEqual(json.loads(sent[0]['data'])['tag'],'gau-update-'+sha)

    def test_shift_summary_reconciles_both_periods(self):
        day=date(2026,12,21)
        slot='FABI_PAPER_DAY_%02d'%(day.toordinal()%42)
        values={'date':day.isoformat(),'net':100,'orders':3,'items':[['X','Fixture',3,100]],
                'shifts':{'reference':'2026-12-14','current':[[20,1],[60,1],[20,1],[0,0]],'previous':[[10,1],[30,1],[10,1],[0,0]]}}
        ledger={'days':{'2026-12-14':{'s':[50,3],'p':None}},'catalog':{}}
        with patch.dict('os.environ',{slot:json.dumps(values)}):
            self.assertEqual(fabi_reports.paper(ledger,date(2026,12,22))['shift_summary']['current'][1],[60,1])
        values['shifts']['current'][0][0]+=1
        with patch.dict('os.environ',{slot:json.dumps(values)}):
            self.assertIsNone(fabi_reports.paper(ledger,date(2026,12,22))['shift_summary'])
