import os
import unittest
import base64
import json
import zlib
from unittest.mock import patch

from app import app


class CostAccessTest(unittest.TestCase):
    @patch.dict(os.environ, {'APP_PASSWORD': 'example'})
    def test_seed_requires_login_and_is_not_cached(self):
        config = {'version': 1, 'prices': {'sample': {}}, 'options': {'bean': 9}}
        env = base64.b64encode(zlib.compress(json.dumps(config).encode())).decode()
        with app.test_client() as client, patch.dict(os.environ, {'RECIPE_PRICES_V1': env}):
            path = '/api/recipes/prices'
            self.assertEqual(client.get(path).status_code, 401)
            with client.session_transaction() as session:
                session['ok'] = True
            result = client.get(path)
            self.assertEqual(result.json, config)
            self.assertIn('no-store', result.headers['Cache-Control'])
            os.environ['RECIPE_PRICES_V1'] = 'invalid'
            self.assertEqual(client.get(path).status_code, 503)
