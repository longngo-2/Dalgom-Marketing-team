import unittest
from paper_reader_policy import clean_issue,clean_story,prose,fnb_headline

def article(title,body,**kwargs):
    return dict(title=title,signal='Cà phê sữa 50.000đ, matcha 70.000đ.',why=body,brand='Cafe X',market='VN',region='Hà Nội',sources=[{'url':'https://example.com/a'}],**kwargs)

class ReaderPolicy(unittest.TestCase):
    def test_remove_filler_keep_verified_price_conditions(self):
        self.assertEqual(prose('Cà phê 50.000đ, chưa gồm VAT. Tuy nhiên, chưa có thông tin về doanh số.'),'Cà phê 50.000đ, chưa gồm VAT.')
        self.assertEqual(prose('Thương hiệu dùng nền trà nhài. Nguồn chưa có số liệu về lượng bán.'),'Thương hiệu dùng nền trà nhài.')
        self.assertEqual(prose('Cà phê 50.000đ; chưa có dữ liệu về lượng bán.'),'Cà phê 50.000đ.')
        self.assertEqual(prose('Không áp dụng vào cuối tuần.'),'Không áp dụng vào cuối tuần.')
    def test_no_index_even_if_body_has_drink(self):
        self.assertFalse(fnb_headline('VN-Index tăng mạnh dù thị trường biến động','Cafe X'))
        self.assertIsNone(clean_story(article('VN-Index tiến gần mốc mới','Cà phê và trà được nhắc đến.')))
        self.assertTrue(fnb_headline('IVEGAN mở menu cà phê thuần chay'))
    def test_translation_reject_and_known_corrections(self):
        self.assertIsNone(clean_story(article('Cà phê mùa đông','Bài viết nói đến 草莓.')))
        original={'title':'COMEBUY 編輯','signal':'中文字','why':'現泡烏瓦紅茶','brand':'COMEBUY','market':'INT','region':'Đài Loan','period':'2026-12-28','sources':[{'url':'https://comebuy2002.com.tw/products/drink/latte-1/'}]}
        row=clean_story(original)
        self.assertIn('hồng trà Uva',row['signal'])
        self.assertNotIn('烏瓦',row['signal'])
        original['sources']=[{'url':'https://coolsis.cool-style.com.tw/life-style/food/45014'}]
        row=clean_story(original)
        self.assertEqual(row['brand'],'Wanpo')
        self.assertIn('95 TWD',row['signal'])
    def test_clean_issue_hides_limits_excludes_stock_and_uses_one_desk(self):
        legit={**article('Cà phê sữa và matcha','Sản phẩm pha bằng sữa thực vật. Chưa có số liệu về doanh thu.'),'cons':'Chưa có dữ liệu', 'editorial':[['Phân tích','Văn lặp'],['Điều chưa biết','Văn lặp']]}
        out=clean_issue({'items':[legit,article('VNIndex tăng điểm','Cà phê')],'editorial_desk':[{'title':'Góc đề xuất','sections':[{'title':'Thử matcha','text':'Đo số ly bán.'}]},{'title':'Phạm vi dữ liệu','sections':[{'title':'Ghi chú','text':'Chưa có số liệu'}]}]})
        self.assertEqual(len(out['items']),1)
        self.assertNotIn('cons',out['items'][0])
        self.assertEqual(out['items'][0]['why'],'Sản phẩm pha bằng sữa thực vật.')
        self.assertEqual(out['items'][0]['editorial'],[])
        self.assertEqual(len(out['editorial_desk']),1)
