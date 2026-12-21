import os
import unittest
from unittest.mock import patch

import dalgom_agents
from agent_workflows import active_workflows, workflow_catalog, workflow_prompt


class WorkflowTest(unittest.TestCase):
    def test_small_answer_does_not_get_engineering_prompts(self):
        self.assertEqual(active_workflows("truong", "Mấy giờ mở cửa?"), ("ponytail",))
        self.assertNotIn("relay_store.py", workflow_prompt("truong", "Mấy giờ mở cửa?"))

    def test_relevant_adaptations(self):
        self.assertEqual(len(workflow_catalog()), 5)
        self.assertIn("ui-ux-pro-max", active_workflows("hoa", "Chỉnh poster"))
        self.assertIn("agent-skills", active_workflows("insight", "So sánh doanh thu FABi"))
        self.assertIn("graphify", active_workflows("truong", "Sửa lỗi giao diện webapp"))
        self.assertIn("superpowers", active_workflows("truong", "Sửa lỗi giao diện webapp"))
        self.assertLess(len(workflow_prompt("truong", "Sửa lỗi giao diện webapp và phân tích doanh thu")), 2000)

    @patch.object(dalgom_agents, "configured", return_value=True)
    @patch.object(dalgom_agents, "cloudflare_request")
    def test_real_generation_receives_selected_workflows(self, model, _configured):
        model.return_value = {"choices":[{"message":{"content":"Kết quả thử"}}]}
        with patch.dict(dalgom_agents._state, {"count": 0, "active": 0, "retry_until": 0}):
            self.assertEqual(dalgom_agents.generate("truong", "Sửa lỗi giao diện webapp"), "Kết quả thử")
        system = model.call_args.kwargs["json"]["messages"][0]["content"]
        self.assertIn("UI UX Pro Max", system)
        self.assertIn("relay_store.py", system)
        self.assertIn("Superpowers", system)

    @patch.dict(os.environ, {"APP_PASSWORD": "unit-test-only"})
    @patch.object(dalgom_agents, "configured", return_value=True)
    @patch.object(dalgom_agents, "cloudflare_request")
    def test_webapp_routes_only_run_after_auth_and_use_workflows(self, model, _configured):
        from app import app
        model.return_value = {"choices":[{"message":{"content":"Kết quả thử"}}]}
        c = app.test_client()
        q = {"role":"hoa", "question":"Chỉnh bố cục poster"}
        self.assertEqual(c.post("/api/agents/ask", json=q).status_code, 401)
        model.assert_not_called()
        with c.session_transaction() as session:
            session.update(ok=True, csrf="fixture")
        self.assertEqual(len(c.get("/api/agents/status").get_json()["workflows"]), 5)
        with patch.dict(dalgom_agents._state, {"count": 0, "active": 0, "retry_until": 0}):
            ask = c.post("/api/agents/ask", json=q, headers={"X-CSRF-Token":"fixture"})
            self.assertEqual(ask.status_code, 200)
            self.assertIn("UI UX Pro Max", model.call_args.kwargs["json"]["messages"][0]["content"])
            discuss = c.post("/api/insight/discuss", json={"question":"So sánh doanh thu"}, headers={"X-CSRF-Token":"fixture"})
            self.assertEqual(discuss.status_code, 200)
            self.assertIn("Agent Skills", model.call_args.kwargs["json"]["messages"][0]["content"])
