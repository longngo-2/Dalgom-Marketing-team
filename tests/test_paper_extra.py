from datetime import datetime
from unittest import TestCase
from unittest.mock import patch
import app
import paper_updates as extra


class PaperSupplement(TestCase):
    def test_fresh_unique_content_and_explicit_scope(self):
        now=datetime(2026,12,19,11,4,tzinfo=extra.HANOI)
        sample=dict(title='Quán cà phê mới tại Hà Nội',
                    url='https://news.google.com/abc',
                    source='Trang tin',region='hn',region_label='Hà Nội',
                    published='2026-12-18T00:00:00Z')
        older=dict(sample,title='Tin tháng 10',published='2026-10-01T00:00:00Z',url='https://news.google.com/old')
        with patch.object(extra,'INDEXES',()),patch.object(extra,'RSS',(('hn','x'),('vn','y'))),patch.object(extra,'get_feed',return_value=[sample,older]):
            result=extra.build(now)
            self.assertEqual(result['edition_id'],'extra-20261219-110400')
            self.assertEqual(len(result['items']),1)
            self.assertIn('chưa đối chiếu',result['items'][0]['signal'])
            self.assertIsNone(extra.build(now,["https://news.google.com/abc"]))

    def test_route_requires_login_and_csrf_and_does_not_replace_morning_issue(self):
        with patch.dict('os.environ',APP_PASSWORD='fixture'),patch.object(app,'_paper_extra_checked',None):
            c=app.app.test_client()
            self.assertEqual(c.post('/api/insight/paper-extra',json={}).status_code,401)
            c.post('/login',data={'password':'fixture'})
            self.assertEqual(c.post('/api/insight/paper-extra',json={}).status_code,403)
            headers={'X-CSRF-Token':c.get('/api/status').json['csrf']}
            old={'date':'2026-12-19','items':[{'sources':[{'url':'https://example.com/in-morning'}]}]}
            with patch.dict(app._daily_cache,report=old),patch.object(extra,'build',return_value={'edition_id':'extra-20261219-110400'}) as run:
                got=c.post('/api/insight/paper-extra',headers=headers,json={'seen':['https://example.com/read']})
                self.assertEqual(got.status_code,200)
                self.assertEqual(got.json['report']['edition_id'],'extra-20261219-110400')
                self.assertEqual(run.call_args.args[1],['https://example.com/in-morning','https://example.com/read'])
                self.assertIs(app._daily_cache['report'],old)
                self.assertEqual(c.post('/api/insight/paper-extra',headers=headers,json={}).status_code,429)
                run.assert_called_once()
