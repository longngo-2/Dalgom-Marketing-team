from unittest import TestCase
from fabi_reports import category_breakdown

class CategoryBreakdown(TestCase):
    def fixture(self, items, day='2026-12-27'):
        return {'end':day,'missing':[],'missing_items':[],'products':items}
    def test_cake_units_and_comparisons(self):
        a=self.fixture({'c':[2,120000],'o':[1,55000],'m':[3,180000],'t':[2,0]})
        b=self.fixture({'c':[4,240000],'o':[1,55000],'d':[1,65000],'m':[2,120000]},'2026-12-20')
        catalog={'c':['Salted Cheese Croffle',''],'o':['Original Croffle',''],'d':['Coconut Croffle',''],'m':['Matcha Latte',''],'t':['Đổi Sữa Hạt','']}
        v=category_breakdown(a,b,catalog)
        rows={r['name']:r for r in v['groups']}
        cake=rows['Bánh croffle'];self.assertEqual((cake['qty'],cake['old_qty'],cake['delta_qty'],cake['net']),(3,6,-3,175000))
        self.assertEqual(next(x for x in cake['items'] if x['name']=='Coconut Croffle')['delta_qty'],-1)
        self.assertEqual(v['qty'],6)
        self.assertEqual(sum(r['net'] for r in v['groups']),355000)
        self.assertEqual(rows['Điều chỉnh / topping']['qty'],2)
    def test_missing_reference_does_not_assume_zero(self):
        a=self.fixture({'c':[2,120000]});b={'end':'2026-12-20','missing_items':['2026-12-20'],'products':{}}
        v=category_breakdown(a,b,{'c':['Salted Cheese Croffle','']})
        self.assertFalse(v['reference_complete'])
        self.assertTrue(all(r['delta_qty'] is None for r in v['groups']))
        self.assertIsNone(category_breakdown(b,a,{}))
    def test_unknown_stays_separate(self):
        a=self.fixture({'x':[2,9000]});v=category_breakdown(a,self.fixture({}),{'x':['Unknown SKU','']})
        self.assertEqual(v['unknown_qty'],2);self.assertEqual(v['qty'],0)
        self.assertEqual(v['groups'][-1]['name'],'Món khác')

    def test_authenticated_report_includes_category_data(self):
        from datetime import date
        from unittest.mock import patch
        import app
        now=date(2026,12,28)
        days={'2026-12-27':{'s':[120000,2],'p':{'c':[2,120000,120000]}},'2026-12-20':{'s':[240000,4],'p':{'c':[4,240000,240000]}}}
        with patch.dict('os.environ',APP_PASSWORD='fixture'),patch.object(app,'_pub_records',return_value=(days,{'c':['Salted Cheese Croffle','']})),patch('fabi_reports.load',return_value=None):
            client=app.app.test_client()
            url='/api/insight/paper-sales?edition=revenue&issue=2026-12-27'
            self.assertEqual(client.get(url).status_code,401)
            client.post('/login',data={'password':'fixture'})
            response=client.get(url)
            self.assertEqual(response.status_code,200)
            categories=response.json['same_weekday']['categories']
            cake=next(x for x in categories['groups'] if x['name']=='Bánh croffle')
            self.assertEqual(cake['delta_qty'],-2)
