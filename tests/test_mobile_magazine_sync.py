import re
import unittest
from pathlib import Path

class MobileMagazineRelease(unittest.TestCase):
    def test_served_html_uses_current_paper_source(self):
        root=Path(__file__).resolve().parents[1]
        html=(root/'web/index.html').read_text()
        source=(root/'web/paper.js').read_text().strip()
        match=re.search(r'<script data-gau-source="paper\.js">([\s\S]*?)</script>',html)
        self.assertIsNotNone(match)
        self.assertEqual(match.group(1).strip(),source)
