from unittest import TestCase
from unittest.mock import patch
import os
from datetime import date, timedelta
import app
import public_fanpage as page


class PublicGuest(TestCase):
    def setUp(self):
        env=patch.dict(os.environ,RENDER='',APP_PASSWORD='test',FACEBOOK_PAGE_ACCESS_TOKEN='expired-for-test')
        env.start()
        self.addCleanup(env.stop)
        self.client=app.app.test_client()
        self.assertEqual(self.client.get('/api/facebook/page').status_code,401)
        self.client.post('/login',data={'password':'test'})
        self.csrf={'X-CSRF-Token':self.client.get('/api/status').json['csrf']}

    def ask(self,q):
        return self.client.post('/api/agents/ask',json={'role':'insight','question':q},headers=self.csrf)

    @patch('app.agent_generate')
    @patch('app.requests.get')
    def test_guest_without_provider_or_ai(self,http,ai):
        self.client.get('/api/agents/status')
        result=self.client.get('/api/facebook/page').json
        self.assertEqual(result['state'],'public')
        self.assertEqual(result['url'],page.PROFILE)
        self.assertTrue(result['posts'])
        self.assertNotIn('expired-for-test',str(result))
        self.assertNotIn('comments',result['posts'][0])
        self.assertEqual(self.client.post('/api/facebook/page').status_code,403)
        self.assertEqual(self.client.post('/api/facebook/page',headers=self.csrf).json,result)
        for link in (page.PROFILE,'https://www.facebook.com/profile.php?id='+page.PROFILE_ID,
                     'https://www.facebook.com/431024853426463'):
            self.assertEqual(self.client.post('/api/library/facebook',json={'url':link},headers=self.csrf).json,result)
        response=self.ask('Xem fanpage công khai').json
        self.assertTrue(response['local'])
        self.assertEqual(response['sources'][0]['url'],page.PROFILE)
        ai.assert_not_called()
        http.assert_not_called()

    @patch('app._social_research')
    @patch('app.agent_generate',return_value='Đã phân tích')
    def test_intent(self,ai,social):
        response=self.ask('Phân tích bài Facebook của dalgom coffee').json
        self.assertIn('61 Nguyễn Hy Quang',ai.call_args.args[2])
        self.assertEqual(response['sources'][0]['url'],page.PROFILE)
        social.assert_not_called()

    def test_public_source_check(self):
        link='https://www.facebook.com/permalink.php?story_fbid=123456789&id='+page.PROFILE_ID
        day=(date.fromisoformat(page.OBSERVED)+timedelta(days=1)).isoformat()
        row={'date':day,'summary':'Món mới','url':link+'&tracking=123'}
        public={'url':page.PROFILE,'intro':'Thông tin công khai mới','posts':[row,row,
                    dict(row,url=link.replace(page.PROFILE_ID,'1111111111'))]}
        data={'version':1,'date':day,'items':[],'public_page':public}
        state=page.snapshot([app._compact_report(data)])
        self.assertEqual(len(state['posts']),2)
        self.assertEqual(state['posts'][0]['url'],link)
        self.assertEqual(state['intro'],public['intro'])
        self.assertEqual(state['hours_note'],'')
        self.assertFalse(page.story_id(link.replace('facebook.com','facebook.com.bad.test')))
        self.assertEqual(len(page.snapshot([dict(data,public_page=dict(public,url='https://example.org'))])['posts']),1)
        self.assertEqual(page.story_id(page.SEEN['url']),page.STORY)
