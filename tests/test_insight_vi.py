"""No external services. Replay saved/partial news and manual, authenticated scans."""
import json
import os
import time
import unittest
from unittest.mock import Mock, patch
from xml.etree import ElementTree

import app
import insight
import insight_vi as vi
from dalgom_agents import brief_context

def headline(title='말차 신메뉴 출시', market='kr'):
    return dict(id=title,region=market,region_label='Hàn Quốc',title=title,url='https://example.org/story',
                source='뉴스',published='2026-12-16')

class ReadingTest(unittest.TestCase):
    def setUp(self):
        self.env=patch.dict(os.environ, APP_PASSWORD='test')
        self.env.start()
        self.addCleanup(self.env.stop)
        with vi._lock:
            vi._cache.clear()
        self.client=app.app.test_client()
        with self.client.session_transaction() as sess:
            sess.update(ok=True,csrf='test')

    def test_translation_filters_and_keeps_only_cited_urls(self):
        url='https://example.org/a'
        article=dict(url=url,scope='article',title='Trà ổi',region='Đài Loan',points=['Vị na'])
        title=dict(url='https://example.org/b',scope='headline',title='Trà dâu',
                   points=['Suy đoán'],analysis='sai',action='sai',summary='sai')
        report=dict(version=1,date='2026-12-17',items=[dict(sources=[{'url':url},{'url':title['url']}])],
                    articles_vi=[article,title,article,dict(article,url='https://example.org/fake')])
        saved=app._compact_report(report)
        a,b=saved['articles_vi']
        self.assertEqual(a['points'],['Vị na'])
        self.assertFalse(b['points'] or b['action'] or b['analysis'] or b['summary'])
        self.assertIn('Vị na',brief_context(saved,'Trà ổi Đài Loan'))
        self.assertNotIn('Suy đoán',brief_context(saved,'Trà dâu'))
        report.pop('articles_vi')
        self.assertEqual(app._compact_report(report)['articles_vi'],[])

    def test_cached_summary_and_lightweight_latest(self):
        with patch.dict(app._daily_cache,checked=time.monotonic()),patch.object(app,'agent_generate') as ai:
            full=self.client.get('/api/insight/daily').get_json()
            lite=self.client.get('/api/insight/daily?latest=1').get_json()
            self.assertEqual(full['report'],lite['report'])
            self.assertTrue(full['history'])
            self.assertNotIn('history',lite)
            ai.assert_not_called()

    def test_rss_is_not_an_article(self):
        doc=ElementTree.fromstring('<item><description>&lt;a href="link"&gt;Tin&lt;/a&gt; Nguồn</description></item>')
        self.assertEqual(insight.excerpt(doc,'Tin - Nguồn','Nguồn'),'')
        doc.find('description').text='<ul><li>Multiple other stories</li></ul>'
        self.assertFalse(insight.excerpt(doc,'Tin','Nguồn'))
        doc.find('description').text='Một dòng mô tả sản phẩm từ chính trang thông tin của nhà phát hành.'
        self.assertTrue(insight.excerpt(doc,'Tin','Nguồn'))

    def test_post_requires_csrf_batches_and_reuses_translations(self):
        a,b=headline(),dict(headline('新品上市','cn'),url='https://example.org/b',excerpt='桂花奶茶')
        answer=[dict(i=0,vi='Ra mắt matcha mới',key='Tự bịa',url='https://bad.invalid'),
                dict(i=1,vi='Ra mắt trà sữa mới',key='Hương hoa quế')]
        snapshot=dict(items=[a,b],errors=[],running=False,updated=None)
        with patch.object(app,'insight_snapshot',return_value=snapshot),patch.object(app,'agent_generate',return_value=json.dumps(answer)) as ai:
            url='/api/insight/feed'
            self.assertEqual(self.client.post(url).status_code,403)
            ai.assert_not_called()
            for _ in range(2):
                payload=self.client.post(url,headers={'X-CSRF-Token':'test'},json={'url':'https://bad.invalid'}).get_json()
                one,two=payload['items']
                self.assertEqual(one['url'],a['url'])
                self.assertEqual(one['scope'],'headline')
                self.assertEqual(one['summary'],'')
                self.assertEqual(two['scope'],'excerpt')
                self.assertEqual(two['summary'],'Hương hoa quế')
                self.assertFalse(vi.SCRIPT.search(str(payload)))
            ai.assert_called_once()

    def test_failed_or_untrusted_translation(self):
        ai=Mock(side_effect=[ValueError(), 'bad json','[{"i": 0, "vi": "Ra món giá 99"}]',
                             '[{"i": 0, "vi":"Tiêu đề 韩国"}]'])
        for n in range(4):
            self.assertEqual(vi.localize([headline('신메뉴 '+str(n))],ai)[0]['title'],'')

    def test_live_korean_promotion_uses_vietnamese_in_both_places(self):
        row=headline('커피 신메뉴 출시')
        with patch.object(app,'_promotion_cache',{}),patch.object(app,'_market_feed',return_value=[row]),patch.object(app,'agent_generate',return_value='[{"i":0,"vi":"Ra mắt món cà phê mới"}]') as ai:
            result=app._promotion_research('Hàn Quốc','kr')
            self.assertIn('Ra mắt món cà phê mới',result['answer'])
            self.assertIn('Ra mắt món cà phê mới',str(result['sources']))
            self.assertFalse(vi.SCRIPT.search(str(result)))
            ai.assert_called_once()

    def test_no_raw_korean_on_competitor_failure(self):
        result=dict(name='Compose Coffee',checked='16/12',news=[headline()],errors=[],
                    evidence=[dict(url='https://example.org/menu',label='Menu',excerpts=['겨울'])])
        with patch.object(app,'_competitor_scan_one',return_value=result),patch.object(app,'_market_feed',return_value=[]),patch.object(app,'agent_generate',side_effect=ValueError()):
            response=app._competitor_research('Compose Coffee')
            self.assertFalse(vi.SCRIPT.search(str(response)))
            self.assertIn('chưa dịch được',response['answer'])

    def test_regional_selection(self):
        rows=[dict(headline(str(n),region),url='https://example.org/'+str(n)) for n,region in enumerate(['hn']*24+['kr','cn','tw','sea','world'])]
        picked=vi.selection(rows+[rows[2]])
        self.assertEqual(len(picked),20)
        self.assertEqual(len({r['region'] for r in picked}),6)
        self.assertEqual(len({r['url'] for r in picked}),20)
