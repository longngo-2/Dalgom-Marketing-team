from datetime import datetime
from io import BytesIO
import os
import unittest
from unittest.mock import patch
from openpyxl import Workbook
import app as service
import dalgom_agents

def export(kind, amount=125000):
    book=Workbook()
    sheet=book.active
    if kind=='summary':
        sheet.title='Doanh thu theo ngày'
        sheet.append(['Doanh thu theo ngày'])
        sheet.append(['Ngày','TEST'])
        sheet.append([None,'Doanh thu','Tổng số hoá đơn'])
        sheet.append([datetime(2026,1,7),amount,2])
        h=book.create_sheet('Doanh thu theo giờ')
        h.append(['10h - 11h',amount,2])
    else:
        sheet.append(['Báo cáo mặt hàng từ 07/01/2026 00:00 đến 07/01/2026 23:59 tại test'])
        sheet.append(['Mã món','Tên món','Đơn vị','Nhóm món','Loại món','Tổng','', '', '07/01/2026\u200b'])
        sheet.append([None]*5+['Đã bán','Doanh thu (net)','Doanh thu (gross)']*2)
        sheet.append(['group',None,None,None,None]+[3,amount,amount]*2)
        sheet.append(['M','Test','ly','Coffee','Uống']+[3,amount,amount]*2)
        sheet.append(['SUM','Tổng','-','-','-']+[3,amount,amount]*2)
        book.copy_worksheet(sheet).title='Tất cả cửa hàng'
    f=BytesIO()
    book.save(f)
    f.seek(0)
    return f,kind+'.xlsx'

class ImportTest(unittest.TestCase):
    def setUp(self):
        env=patch.dict(os.environ, APP_PASSWORD='mock', CLOUDFLARE_ACCOUNT_ID='0'*32,CLOUDFLARE_API_TOKEN='mock')
        env.start();self.addCleanup(env.stop)
        self.client=service.app.test_client()
        self.client.post('/login',data=dict(password='mock'))
        self.auth={'X-CSRF-Token':self.client.get('/api/status').json['csrf']}
    def upload(self,*files):
        return self.client.post('/api/insight/import',headers=self.auth,data={'files':list(files)})
    def test_two_reports(self):
        r=self.upload(export('summary'),export('items'))
        self.assertEqual(r.status_code,200,r.get_json())
        self.assertEqual(r.json['days']['2026-01-07'],dict(s=[125000,2],p={'M':[3,125000,125000]}))
        self.assertEqual(r.json['hours'][0]['rows'][10],[125000,2])
    def test_partial(self):
        self.assertEqual(self.upload(export('items')).status_code,200)
        self.assertEqual(self.upload(export('summary')).status_code,200)
    def test_mismatch_or_invalid(self):
        self.assertEqual(self.upload(export('items',120000),export('summary')).status_code,422)
        self.assertEqual(self.upload((BytesIO(b'not a sheet'),'file.xlsx')).status_code,422)
    def test_protected(self):
        for endpoint in ['import','discuss']:
            self.assertEqual(self.client.post('/api/insight/'+endpoint).status_code,403)
        self.client.post('/logout')
        self.assertEqual(self.client.get('/api/insight/ledger').status_code,401)
    def test_unrestricted_followup(self):
        with patch.object(dalgom_agents,'cloudflare_request',return_value={'choices':[{'message':{'content':'ok'}}]}) as model:
            q='Giả sử đi du lịch thì liên hệ với Phê La thế nào?'
            res=self.client.post('/api/insight/discuss',headers=self.auth,json={'question':q,'analysis':'THUAN-TEST','history':[{'role':'user','text':'Ngu canh'}]})
            self.assertEqual(res.json['answer'],'ok')
            prompt=model.call_args.kwargs['json']['messages'][1]['content']
            for s in [q,'Ngu canh','THUAN-TEST']:
                self.assertIn(s,prompt)

    def test_concise_insight_instruction_keeps_the_full_answer(self):
        supplied = 'Số liệu. ' * 150
        with patch.dict(os.environ, INSIGHT_BRIEF_WORDS='90'), patch.object(
                dalgom_agents, 'cloudflare_request',
                return_value={'choices': [{'message': {'content': supplied}}]}) as model:
            result = self.client.post('/api/insight/discuss', headers=self.auth,
                                      json={'question': 'Phân tích chi tiết theo từng ngày'})
            prompt = model.call_args.kwargs['json']['messages'][0]['content']
            self.assertIn('90 từ', prompt)
            self.assertIn('chênh lệch bằng số', prompt)
            self.assertEqual(result.json['answer'], supplied.strip())
