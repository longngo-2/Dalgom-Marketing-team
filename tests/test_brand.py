import json
from pathlib import Path
import unittest
from dalgom_agents import brand_copy

class BrandTests(unittest.TestCase):
    def test_copy(self):
        for text in ('DALGOM COFFEE', 'Dalgom', 'dalgom Coffee', 'DalGom_Coffee'):
            self.assertEqual(brand_copy('**'+text+'**'), '**dalgom coffee**')
        self.assertEqual(brand_copy('#DalgomCoffee'), '#dalgomcoffee')
        for value in ('https://example.com/Dalgom-Test', 'dalgom coffee', 'coffee', 'original-dalgom.jpg'):
            self.assertEqual(brand_copy(value), value)

    def test_manifest(self):
        web = Path(__file__).parent.parent/'web'
        manifest = json.loads((web/'manifest.webmanifest').read_text())
        self.assertEqual(manifest['short_name'],'dalgom coffee')
        self.assertTrue(manifest['name'].startswith('dalgom coffee'))
        for name in ['index.html','studio.html','work.html','agent-chat.js','sw.js','widget-gallery.js']:
            self.assertNotRegex((web/name).read_text(), r'\b(?:Dalgom|DALGOM|dalgom Coffee)\b')


    def test_find_source_beyond_first_page(self):
        from dalgom_agents import brief_context
        items = [{'brand':f'Quán {i}', 'title':'Món mới', 'signal':'Mới ra mắt'} for i in range(21)]
        items.append({'brand':'Thử nghiệm', 'title':'Mè đen', 'signal':'Kem mè đen',
                      'sources':[{'url':'https://example.org/22'}]})
        prompt = brief_context({'items':items},'me den')
        self.assertIn('Nguồn 1 https://example.org/22',prompt)
        self.assertIn('Quán 20',prompt)
        self.assertLessEqual(len(prompt),8500)

    def test_format_old_reports_and_keep_links(self):
        from dalgom_agents import report_copy
        source = {'url':'https://example.org/Dalgom', 'title':'Dalgom Coffee'}
        result = report_copy({'items':[{'sources':[source]}], 'archive':[{'note':'DALGOM'}]})
        self.assertEqual(result['archive'][0]['note'], 'dalgom coffee')
        copy = result['items'][0]['sources'][0]
        self.assertEqual(copy['title'], 'dalgom coffee')
        self.assertEqual(copy['url'], source['url'])
        self.assertEqual(source['title'],'Dalgom Coffee')

    def test_restaurant_skills_are_routed_to_agents_not_general_copy(self):
        from dalgom_agents import restaurant_skills
        types = restaurant_skills('insight', 'Phân tích doanh thu tháng và vì sao thiếu hóa đơn')
        self.assertEqual(len(types), 2)
        self.assertIn('B04', types[0][1])
        self.assertIn('cùng thứ', types[1][1])
        self.assertNotIn('https://github.com', types[0][1])
        self.assertEqual([s for s,_ in restaurant_skills('so', 'Tính giá vốn và giá bán trên Grab')], ['dalgom-loi-nhuan-thuc-don'])
        self.assertEqual(restaurant_skills('hoa', 'Ảnh bài doanh thu'), ())
        self.assertEqual(restaurant_skills('insight', 'Dịch bài về matcha'), ())
        self.assertEqual(restaurant_skills('insight', 'Chào', '../../foo'), ())

    def test_revenue_skill_loaded_in_provider_request_without_live_call(self):
        from unittest.mock import patch
        from dalgom_agents import generate
        answer = {"choices":[{"message":{"content":"Đã đọc số."}}]}
        with patch("dalgom_agents.configured", return_value=True), patch("dalgom_agents.cloudflare_request", return_value=answer) as send, patch("dalgom_agents._state", {"day":"", "count":0, "active":0, "retry_until":0, "status":"test"}):
            self.assertEqual(generate('insight','Phân tích doanh thu',discussion=True),'Đã đọc số.')
            prompt=send.call_args.kwargs["json"]["messages"][0]["content"]
            self.assertIn('dalgom-loi-nhuan-thuc-don', prompt)
            self.assertIn('không trừ lại phí', prompt)
            self.assertIn('dalgom-ca-ban-va-tim-quan', prompt)
