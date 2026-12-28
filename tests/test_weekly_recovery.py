import unittest
from datetime import date,timedelta
from unittest.mock import patch
import app

class WeeklyRecovery(unittest.TestCase):
    def fixture(self,n=14):
        today=date(2026,12,28)
        days={}
        for i in range(1,n+1):
            d=today-timedelta(days=i)
            days[d.isoformat()]={'s':[1000,2], 'p':{'T':[2,1000,1000]},
              'shifts':{'reference':(d-timedelta(days=7)).isoformat(),'current':[[400,1],[600,1],[0,0],[0,0]],'previous':[[400,1],[600,1],[0,0],[0,0]]}}
        return today,days
    def test_fully_reconciled_week_shifts(self):
        now,days=self.fixture()
        with patch.object(app,'_pub_records',return_value=(days,{'T':['Trà','']})):
            r=app._pub_paper(None,now)
        self.assertEqual(r['weekly']['qty'],14)
        self.assertEqual(r['weekly_shifts']['current'][0],[2800,7])
        days['2026-12-26']['shifts']['previous'][0]=[3,1]
        self.assertIsNone(app._week_shift_totals(days,now-timedelta(days=1)))
    def test_owner_weekly_endpoint_derives_edition(self):
        now,days=self.fixture()
        with patch.dict('os.environ',APP_PASSWORD='fixture'),patch.object(app,'_pub_records',return_value=(days,{})),patch.object(app,'_weekly_editorial',return_value=None),patch('fabi_reports.load',return_value=None):
            c=app.app.test_client()
            url='/api/insight/paper-sales?edition=weekly&issue=2026-12-27'
            self.assertEqual(c.get(url).status_code,401)
            c.post('/login',data={'password':'fixture'})
            r=c.get(url)
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json['weekly_comparison']['current']['net'],7000)
            self.assertTrue(r.json['weekly_editorial']['sections'])
            self.assertEqual(r.json['weekly_shifts']['reference'][0],[2800,7])
    def test_closed_week_visible_even_if_reference_missing(self):
        now,days=self.fixture(7)
        with patch.object(app,'_pub_records',return_value=(days,{})),patch.object(app,'_editorial_snapshots',return_value={}),patch.object(app,'_weekly_editorial',return_value=None),patch('fabi_reports.load',return_value=None):
            rows=app._revenue_editions(now)
            self.assertTrue(next(x for x in rows if x['date']=='2026-12-27')['weekly'])
            self.assertEqual(app._pub_paper(None,now)['weekly']['net'],7000)
            self.assertNotIn('delta',app._pub_paper(None,now)['comparisons'][1])

class EditorialRecovery(unittest.TestCase):
    def test_long_source_group_splits_without_losing_articles(self):
        from datetime import datetime
        import paper_updates as p
        from contextlib import ExitStack
        rows=[]
        for market in ('hn','kr'):
            for i in range(4):
                rows.append(dict(region=market,brand=f'Brand-{market}-{i}',place='Place',date='2026-12-28',source_title=f'Title-{market}-{i}',url=f'https://example-{market}-{i}.com/article',image='https://example.com/img.jpg',official=True,body=('Nội dung kiểm chứng của món. '*225)))
        calls=[]
        def generate(*args,context,**kwargs):
            calls.append(len(context))
            assert len(context)<=16500
            return 'fixture'
        def decode(response,group,diagnostics,market_batch):
            return 'Bản tin về đồ uống',[(r,dict(market='VN' if r['region']=='hn' else 'INT',brand=r['brand'],title='Món '+r['brand'],signal='Mô tả nguồn '+r['brand'],why='Phân tích',cons='Giới hạn',sources=[{'url':r['url']}])) for r in group],[]
        with ExitStack() as stack:
            for name,val in [('WP_SITES',(None,)),('INDEXES',()),('MENU_SOURCES',()),('SITES',()),('RSS',())]:
                stack.enter_context(patch.object(p,name,val))
            stack.enter_context(patch.object(p,'_wp',return_value=rows))
            stack.enter_context(patch('dalgom_agents.editorial_skill_guides',return_value=(list(range(12)),[])))
            stack.enter_context(patch('dalgom_agents.status',return_value={'configured':True}))
            stack.enter_context(patch('dalgom_agents.generate',side_effect=generate))
            stack.enter_context(patch.object(p,'_decode',side_effect=decode))
            result=p.build(datetime(2026,12,28,9,0,tzinfo=p.HANOI))
        self.assertEqual(len(result['items']),8)
        self.assertGreater(len(calls),2)
