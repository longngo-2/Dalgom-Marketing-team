import unittest
from datetime import datetime
from unittest.mock import patch
import paper_updates as p

class SourceReserveTests(unittest.TestCase):
    def test_kafa_visible_header_date(self):
        u=p.PRESS_RESERVES[0][3]
        html='<header><time datetime="2026-12-03">03 . 12 . 2026</time></header><p>'+('Cà phê tại Hà Nội. '*18)+'</p>'
        self.assertEqual(p._parse_official_page(u,html).meta['date'],'2026-12-03')
        self.assertNotIn('date',p._parse_official_page('https://example.com/news-detail/x',html).meta)

    def test_wootea_article_not_nav(self):
        u=p.PRESS_RESERVES[1][3]
        html='<div>人氣手搖飲品牌五桐號將於2026年12月17日推出全新冬季限定【草莓系列】'+('草莓飲品三款價格99元。'*8)+'</div><div>'+('新鮮草莓與鮮奶。'*12)+'</div><div>'+('茶飲加入手作粉粿。'*12)+'</div><div>飲品價目 尋找門市 加盟專區</div><div>'+('不相關文字'*20)+'</div>'
        parsed=p._parse_official_page(u,html)
        self.assertEqual(parsed.meta['date'],'2026-12-17')
        self.assertEqual(len(parsed.paragraphs),3)
        self.assertFalse(p._parse_official_page('https://example.com/news-detail/strawberry2026/',html).paragraphs)

    def test_reserve_skips_seen_url(self):
        site=p.PRESS_RESERVES[1]
        with patch.object(p,'_official_fetch') as fetch:
            self.assertEqual(p._press_reserve(site,datetime(2026,12,28,tzinfo=p.HANOI),{p._story_url(site[3])}),[])
            fetch.assert_not_called()
