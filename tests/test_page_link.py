import json
import unittest
from unittest.mock import patch
import facebook_link as link

class PageRead(unittest.TestCase):
    @patch('facebook_link._get')
    def test_existing_grant(self,get):
        get.side_effect=[dict(id='1'),dict(id='2',access_token='delegated'),dict(data=[
            dict(id='2_99',message='Cà phê',comments={'summary':{'total_count':0},'data':[{'name':'personal'}]}),
            dict(id='3_45',message='unrelated')])]
        result=link.read_page('Bearer user','2')
        self.assertEqual(result['state'],'connected')
        self.assertEqual(result['posts'][0]['comments'],0)
        self.assertEqual(len(result['posts']),1)
        self.assertEqual(get.call_args.args,('2/posts','delegated'))
        for secret in ('personal','delegated','unrelated'):
            self.assertNotIn(secret,json.dumps(result))

    @patch('facebook_link._get')
    def test_wrong_page(self,get):
        get.side_effect=[dict(id='9'),dict(id='2')]
        self.assertEqual(link.read_page('wrong','2')['state'],'wrong_page')
        self.assertEqual(get.call_count,2)

    @patch('facebook_link._get')
    def test_post_only(self,get):
        get.side_effect=[dict(id='2'),link.PageError('read_denied'),dict(data=[dict(id='2_18')])]
        result=link.read_page('x','2')
        self.assertIsNone(result['posts'][0]['comments'])
        self.assertNotIn('comments',get.call_args.kwargs['fields'])

    @patch('facebook_link.requests.get')
    def test_provider_errors(self,get):
        response=get.return_value.__enter__.return_value
        response.status_code=400
        response.json.return_value={'error':{'code':190,'error_subcode':463,'message':'secret'}}
        result=link.read_page('demo','2')
        self.assertEqual(result['state'],'expired')
        self.assertNotIn('secret',str(result))
        self.assertFalse(get.call_args.kwargs['allow_redirects'])
