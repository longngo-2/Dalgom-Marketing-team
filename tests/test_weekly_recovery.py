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
            for name,val in [('WP_SITES',(None,)),('INDEXES',()),('MENU_SOURCES',()),('SITES',()),('RSS',()),('PRESS_RESERVES',())]:
                stack.enter_context(patch.object(p,name,val))
            stack.enter_context(patch.object(p,'_wp',return_value=rows))
            stack.enter_context(patch('dalgom_agents.editorial_skill_guides',return_value=(list(range(12)),[])))
            stack.enter_context(patch('dalgom_agents.status',return_value={'configured':True}))
            stack.enter_context(patch('dalgom_agents.generate',side_effect=generate))
            stack.enter_context(patch.object(p,'_decode',side_effect=decode))
            result=p.build(datetime(2026,12,28,9,0,tzinfo=p.HANOI))
            supplement=p.build(datetime(2026,12,28,9,0,tzinfo=p.HANOI),target_counts={'VN':1,'INT':0})
            self.assertEqual([a['market'] for a in supplement['items']],['VN'])
        self.assertEqual(len(result['items']),8)
        self.assertGreater(len(calls),2)

    def test_article_analysis_stays_on_subject(self):
        import paper_updates as p
        text=p._source_checked_interpretation({'brand':'SOLUS'},'Matcha Latte và Cold Whisk','Menu matcha tại SOLUS')
        self.assertIn('SOLUS',text)
        self.assertNotIn('dalgom coffee',text.lower())
        self.assertGreater(len(text),130)
        self.assertIn('Không nhắc dalgom coffee hoặc đưa khuyến nghị trong từng bài',p.PROMPT)

    def test_neutral_article_passes_actual_editorial_validation(self):
        import json
        import paper_updates as p
        row={'brand':'Cafe X','region':'hn','place':'Hà Nội','date':'2026-12-28','url':'https://example.com/a','source_title':'Menu Cafe X','official':True,'image':'https://example.com/a.jpg','body':'Menu niêm yết cà phê sữa và trà nhài. Cà phê sữa sử dụng espresso, trà nhài có hương hoa.','segments':['Menu công bố cà phê sữa và trà nhài.','Cà phê sữa sử dụng espresso, trà nhài có hương hoa.']}
        signal='Menu Cafe X liệt kê cà phê sữa sử dụng espresso và trà nhài có hương hoa, hai lựa chọn được phân biệt theo nền đồ uống.'
        analysis='Cafe X phân biệt các sản phẩm thông qua nền cà phê và nền trà. Mỗi nhóm tạo ra một hướng lựa chọn theo hương vị khác nhau, thay vì chỉ nhấn vào hình ảnh bên ngoài. Thông tin công bố chưa cho biết món nào được gọi nhiều hơn.'
        analysis=analysis+' '+analysis
        self.assertGreater(len(analysis),380)
        doc={'title':'Menu đồ uống tại Hà Nội','articles':[{'i':0,'brand':'Cafe X','title':'Cafe X phân biệt cà phê sữa và trà nhài','signal':signal,'analysis':analysis,'limit':'Chưa có dữ liệu số bán hay giá vốn.','evidence':[1,2]}],'proposals':[]}
        diagnostics={}
        try: _,articles,_=p._decode(json.dumps(doc),[row],diagnostics,market_batch=True)
        except ValueError: self.fail(str(diagnostics))
        self.assertEqual(len(articles),1)
        self.assertNotIn('dalgom coffee',articles[0][1]['why'].lower())
