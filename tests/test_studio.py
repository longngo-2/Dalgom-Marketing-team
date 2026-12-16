"""Regression checks for Studio. Use python -m unittest discover -s tests."""
import io
import os
import unittest
from unittest.mock import patch

from PIL import Image
import app as studio
import dalgom_agents
from cloudflare_ai import AgentError


class StudioTest(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, {
            "APP_PASSWORD": "test-only",
            "CLOUDFLARE_ACCOUNT_ID": "0"*32,
            "CLOUDFLARE_API_TOKEN": "offline-test",
        }, clear=True)
        env.start()
        self.addCleanup(env.stop)
        deny = patch("requests.sessions.Session.request", side_effect=AssertionError("Unexpected network"))
        deny.start()
        self.addCleanup(deny.stop)
        self.client = studio.app.test_client()
        self.client.post('/login', data={"password": "test-only"})
        self.auth = {"X-CSRF-Token": self.client.get("/api/status").get_json()["csrf"]}
        self.state = patch.dict(studio._image_state, active=False, used=0)
        self.state.start()
        self.addCleanup(self.state.stop)

    def test_no_ai_on_load(self):
        with patch("threading.Thread.start") as spawned:
            for page in ["/", "/studio", "/api/status", "/api/work/demo", "/api/agents/status", "/health"]:
                with self.client.get(page) as r:
                    self.assertEqual(200, r.status_code)
            spawned.assert_not_called()

    def test_session(self):
        self.assertEqual(403, self.client.post("/api/agents/ask",json={}).status_code)
        self.client.post("/logout")
        r = self.client.get("/api/agents/status")
        self.assertEqual(r.status_code, 401)
        self.assertTrue(r.headers.get("X-Request-ID"))

    def test_write_post_not_social_scan(self):
        with patch.object(studio, "agent_generate", return_value="Bài viết") as write:
            r = self.client.post("/api/agents/ask", headers=self.auth,
                json={"role": "team","question": "Viết bài Facebook về món matcha latte"})
            self.assertEqual("Bài viết", r.get_json().get("answer"))
            write.assert_called_once()

    def test_refund_ai_errors(self):
        with patch.dict(dalgom_agents._state, count=0, retry_until=0), patch.object(
            dalgom_agents, "cloudflare_request", side_effect=AgentError("test", 502)):
            r=self.client.post("/api/agents/ask", headers=self.auth,
                json={"role": "viet","question": "Viết bài"})
            self.assertEqual(502, r.status_code)
            self.assertEqual(0, dalgom_agents.status()["used"])
            self.assertFalse(dalgom_agents.status()["busy"])

    def test_one_completed_image(self):
        def request():
            raw=io.BytesIO()
            Image.new("RGB",(840,840)).save(raw,format="PNG")
            raw.seek(0)
            return self.client.post("/api/edit",headers=self.auth,
                data={"prompt":"Kiểm thử","original":(raw,"input.png"),"size":"1024x1024"})
        with patch.object(studio, "edit_image", side_effect=AgentError("test", 502)):
            self.assertEqual(502, request().status_code)
        self.assertFalse(studio._image_state["active"])
        self.assertEqual(0,studio._image_state["used"])
        with patch.object(studio, "edit_image",return_value=io.BytesIO(b"result")) as mock:
            with request() as r:
                self.assertEqual(200,r.status_code)
            self.assertEqual((1024,1024),mock.call_args.args[-1])
        self.assertEqual(1,studio._image_state["used"])
