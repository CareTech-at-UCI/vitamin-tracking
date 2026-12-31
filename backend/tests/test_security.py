"""Authorization regression tests. All Auth, database and inference calls are isolated."""

import re
from unittest import TestCase
from unittest.mock import Mock, call, patch

from fastapi.testclient import TestClient
from httpx import ReadTimeout, RemoteProtocolError
from supabase_auth.errors import AuthApiError, AuthRetryableError

from app.api.core.config import Settings
from app.api.core.security import MAX_BODY_BYTES, MinuteLimit
from app.api.deps.supabase import get_supabase_admin

# Import the real application without requiring a linked Supabase project or .env.
with patch("app.api.core.config.get_settings", return_value=Settings(
    _env_file=None,
    supabase_url="https://example.invalid",
    supabase_anon_key="test",
    supabase_service_role_key="test",
    roboflow_api_key="test",
    enable_workshop=False,
)):
    from app.main import app


OWNER = "44728848-87d7-45ea-99d2-e6600c49b8d1"
OTHER = "e1d4fa47-9b53-4fc1-84d0-79c1b84a663c"
API = "/api/v1"


class SecurityTests(TestCase):
    def setUp(self):
        self.db = Mock()
        self.user = Mock(id=OWNER, app_metadata={}, user_metadata={"vitamind_admin": True})
        self.db.auth.get_user.return_value = Mock(user=self.user)
        self.query = self.db.table.return_value
        for method in ("select", "insert", "update", "delete", "eq", "limit", "order"):
            getattr(self.query, method).return_value = self.query
        self.query.execute.return_value = Mock(data=[])
        app.dependency_overrides[get_supabase_admin] = lambda: self.db
        self.addCleanup(app.dependency_overrides.clear)
        self.client = TestClient(app, headers={"Authorization": "Bearer test-session"})

    def test_every_mounted_api_operation_requires_auth(self):
        self.client.headers.clear()
        for path, methods in app.openapi()["paths"].items():
            if not path.startswith(API):
                continue
            url = re.sub(r"{[^}]+}", "1", path)
            for method, operation in methods.items():
                with self.subTest(method=method, path=path):
                    self.assertTrue(operation.get("security"))
                    response = self.client.request(method, url)
                    self.assertEqual(response.status_code, 401, response.text)
                    self.assertEqual(response.headers["www-authenticate"], "Bearer")
        self.db.auth.get_user.assert_not_called()
        self.db.table.assert_not_called()

    def test_health_is_public_workshop_is_disabled(self):
        self.client.headers.clear()
        self.assertEqual(self.client.get("/health").status_code, 200)
        self.assertEqual(self.client.get(API + "/todos/").status_code, 404)

    def test_anonymous_supabase_session_is_not_an_account(self):
        self.user.is_anonymous = True
        self.assertEqual(self.client.get(API + "/profile/").status_code, 401)
        self.db.table.assert_not_called()

    def test_request_windows_are_independent(self):
        limit = MinuteLimit(1)
        with patch("app.api.core.security.monotonic", side_effect=[0, 1, 2, 60]):
            self.assertTrue(limit.allow("one"))
            self.assertFalse(limit.allow("one"))
            self.assertTrue(limit.allow("two"))
            self.assertTrue(limit.allow("one"))

    def test_invalid_and_expired_sessions(self):
        self.db.auth.get_user.side_effect = AuthApiError("private upstream error", 403, "bad_jwt")
        for auth in ("Basic test", "Bearer ", "Bearer malformed token", "Bearer expired"):
            response = self.client.get(API + "/meals/", headers={"Authorization": auth})
            self.assertEqual(response.status_code, 401)
            self.assertNotIn("private", response.text)
        self.db.table.assert_not_called()
        self.db.auth.get_user.assert_called_once_with("expired")

    def test_disconnected_auth_retries_only_verification(self):
        self.db.auth.get_user.side_effect = [RemoteProtocolError("closed"), Mock(user=self.user)]
        self.assertEqual(self.client.get(API + "/meals/").status_code, 200)
        self.assertEqual(self.db.auth.get_user.call_args_list, [call("test-session")] * 2)
        self.query.execute.assert_called_once()

    def test_auth_outage_denies_access_without_requesting_sign_in(self):
        for error, attempts in [
            (ReadTimeout("private"), 2), (RemoteProtocolError("private"), 2),
            (AuthRetryableError("private", 503), 2),
            (AuthApiError("private", 429, None), 1), (RuntimeError("private"), 1),
        ]:
            with self.subTest(error=type(error).__name__):
                self.db.auth.get_user.reset_mock()
                self.db.auth.get_user.side_effect = error
                response = self.client.get(API + "/meals/")
                self.assertEqual(response.status_code, 503)
                self.assertEqual(self.db.auth.get_user.call_count, attempts)
                self.assertNotIn("www-authenticate", response.headers)
                self.assertNotIn("private", response.text)
                self.db.table.assert_not_called()

    def test_foreign_account_ids_are_rejected_before_queries(self):
        for method, path in [
            ("GET", f"/users/{OTHER}"), ("DELETE", f"/users/{OTHER}"),
            ("PATCH", f"/users/{OTHER}"), ("GET", f"/meals/user/{OTHER}"),
            ("GET", f"/meals/recent-foods?user_id={OTHER}&date=2026-10-01"),
            ("GET", f"/dashboard/week?user_id={OTHER}"),
            ("GET", f"/vitamin-breakdown/?user_id={OTHER}&date=2026-10-01"),
            ("GET", f"/vitamin-breakdown/week?user_id={OTHER}&anchor_date=2026-10-01"),
            ("PUT", f"/user-diet-plans/user/{OTHER}/sync"),
            ("PUT", f"/user-diet-restrictions/user/{OTHER}/sync"),
            ("GET", f"/nutrient-goals/user/{OTHER}"),
            ("DELETE", f"/nutrient-goals/user/{OTHER}/nutrient/1"),
        ]:
            with self.subTest(path=path):
                response = self.client.request(method, API + path)
                self.assertEqual(response.status_code, 403, response.text)
        self.db.table.assert_not_called()

    def test_admin_requires_server_managed_flag(self):
        for method, path in [
            ("GET", "/users/"), ("POST", "/users/"), ("POST", "/nutrients/"),
            ("DELETE", "/diet_restrictions/1"), ("PATCH", "/dietary_plans/1"),
        ]:
            self.assertEqual(self.client.request(method, API + path).status_code, 403)
        self.db.table.assert_not_called()
        self.user.app_metadata["vitamind_admin"] = True
        self.assertEqual(self.client.get(API + "/users/").status_code, 200)

    def test_meal_create_uses_session(self):
        body = {"consumed_at": "2026-10-01T12:00:00Z", "type": "lunch"}
        response = self.client.post(API + "/meals/", json={**body, "user_id": OTHER})
        self.assertEqual(response.status_code, 403)
        self.db.table.assert_not_called()
        self.query.execute.return_value = Mock(data=[{
            **body, "id": 2, "user_id": OWNER, "notes": None,
            "created_at": body["consumed_at"], "updated_at": body["consumed_at"],
        }])
        response = self.client.post(API + "/meals/", json=body)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.query.insert.call_args.args[0]["user_id"], OWNER)

    def test_meal_reads_and_writes_filter_owner(self):
        for method, path, status in [
            ("GET", "/meals/", 200), ("GET", "/meals/3", 404),
            ("PUT", "/meals/3", 404), ("DELETE", "/meals/3", 404),
        ]:
            self.db.reset_mock()
            response = self.client.request(method, API + path, json={"notes": "sample"})
            self.assertEqual(response.status_code, status)
            self.query.eq.assert_any_call("user_id", OWNER)
            self.db.auth.get_user.assert_called_once_with("test-session")
            self.assertIn("no-store", response.headers["cache-control"])

    def test_meal_delete_removes_only_owned_images_before_cascade(self):
        paths = [f"{OWNER}/3/a.jpg", f"{OWNER}/3/b.webp"]
        self.query.execute.side_effect = [
            Mock(data=[{"id": 3}]), Mock(data=[{"image_path": p} for p in paths]),
            Mock(data=[{"id": 3}]),
        ]
        response = self.client.delete(API + "/meals/3")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.query.eq.call_args_list, [
            call("id", 3), call("user_id", OWNER),
            call("user_id", OWNER), call("meal_id", 3),
            call("id", 3), call("user_id", OWNER),
        ])
        self.db.storage.from_.assert_called_once_with("scan-images")
        self.db.storage.from_.return_value.remove.assert_called_once_with(paths)
        self.query.delete.assert_called_once()

    def test_meal_delete_without_photos_skips_storage(self):
        self.query.execute.side_effect = [Mock(data=[{"id": 3}]), Mock(data=[]), Mock(data=[{"id": 3}])]
        self.assertEqual(self.client.delete(API + "/meals/3").status_code, 200)
        self.db.storage.from_.assert_not_called()

    def test_meal_delete_keeps_record_on_storage_failure(self):
        self.query.execute.side_effect = [
            Mock(data=[{"id": 3}]), Mock(data=[{"image_path": f"{OWNER}/3/a.png"}]),
        ]
        self.db.storage.from_.return_value.remove.side_effect = RuntimeError("private error")
        response = self.client.delete(API + "/meals/3")
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("private", response.text)
        self.query.delete.assert_not_called()

    def test_meal_delete_checks_owner_and_all_image_paths_before_removal(self):
        self.assertEqual(self.client.delete(API + "/meals/3").status_code, 404)
        for path in [f"{OTHER}/3/b.jpg", f"{OWNER}/4/b.jpg", f"{OWNER}/3/../b.jpg"]:
            self.query.execute.side_effect = [
                Mock(data=[{"id": 3}]),
                Mock(data=[{"image_path": f"{OWNER}/3/a.jpg"}, {"image_path": path}]),
            ]
            self.assertEqual(self.client.delete(API + "/meals/3").status_code, 503)
        self.db.storage.from_.assert_not_called()
        self.query.delete.assert_not_called()

    def test_missing_or_foreign_parent_prevents_nested_writes(self):
        for method, path, body, column in [
            ("POST", "/meal_items/", {"meal_id": 2, "item_name": "pear", "serving_size": 1}, "user_id"),
            ("PUT", "/meal_items/meal/2/sync", {"items": []}, "user_id"),
            ("DELETE", "/meal_items/3", None, "meals.user_id"),
            ("GET", "/meal-nutrients/meal/3", None, "meals.user_id"),
            ("POST", "/meal-nutrients/", {"item_id": 3, "nutrient_id": 1, "quantity": 2}, "meals.user_id"),
            ("PUT", "/meal-nutrients/meal/3/sync", {"nutrients": [{"nutrient_id": 1, "quantity": 2}]}, "meals.user_id"),
            ("DELETE", "/meal-nutrients/item/3/nutrient/1", None, "meals.user_id"),
        ]:
            with self.subTest(path=path):
                self.db.reset_mock()
                response = self.client.request(method, API + path, json=body)
                self.assertEqual(response.status_code, 404, response.text)
                self.query.eq.assert_any_call(column, OWNER)
                self.query.delete.assert_not_called()
                self.query.update.assert_not_called()
                self.query.insert.assert_not_called()

    def test_nested_reads_allow_owned_records(self):
        self.query.execute.side_effect = [Mock(data=[{"id": 3}]), Mock(data=[
            {"item_id": 3, "nutrient_id": 1, "quantity": 5},
        ])]
        response = self.client.get(API + "/meal-nutrients/meal/3")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)
        self.query.eq.assert_any_call("meals.user_id", OWNER)

    def test_global_lists_exclude_custom_entries(self):
        for path in ("/diet_restrictions/", "/dietary_plans/"):
            self.query.reset_mock()
            self.assertEqual(self.client.get(API + path).status_code, 200)
            self.query.eq.assert_called_with("is_custom", False)
            self.assertEqual(self.client.get(API + path + "?is_custom=true").status_code, 403)

    def test_cors_allows_local_bearer_requests(self):
        headers = {
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        }
        response = self.client.options(API + "/profile/", headers=headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["access-control-allow-origin"], headers["Origin"])
        headers["Origin"] = "https://untrusted.invalid"
        response = self.client.options(API + "/profile/", headers=headers)
        self.assertNotIn("access-control-allow-origin", response.headers)

    def test_backend_error_details_are_private(self):
        self.query.execute.side_effect = RuntimeError("private database error")
        response = self.client.get(API + "/meals/")
        self.assertEqual(response.status_code, 500)
        self.assertNotIn("private database error", response.text)

    def test_size_limit_runs_before_form_parsing(self):
        response = self.client.post(API + "/scan/infer", headers={"Content-Length": str(MAX_BODY_BYTES + 1)})
        self.assertEqual(response.status_code, 413)
        self.db.auth.get_user.assert_not_called()

    @patch("app.api.v1.endpoints.scan.get_roboflow_client")
    def test_invalid_image_and_scan_limit_never_call_provider(self, provider):
        files = {"image": ("photo.jpg", b"invalid data", "image/jpeg")}
        with patch("app.api.core.security.scan_limit", MinuteLimit(1)), patch(
            "app.api.core.security.monotonic", return_value=1
        ):
            self.assertEqual(self.client.post(API + "/scan/infer", files=files).status_code, 415)
            self.assertEqual(self.client.post(API + "/scan/infer", files=files).status_code, 429)
        provider.assert_not_called()
