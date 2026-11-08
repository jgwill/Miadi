import argparse
import importlib.util
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

MODULE_PATH = Path(__file__).parents[1] / "scripts" / "miadi_review.py"
SPEC = importlib.util.spec_from_file_location("miadi_review", MODULE_PATH)
miadi_review = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(miadi_review)


class FakeResponse:
    def __init__(self, payload, status=200):
        self.payload = json.dumps(payload).encode("utf-8")
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self):
        return self.payload


class MiadiReviewTests(unittest.TestCase):
    def test_extracts_video_url_field(self):
        content = "# Review\n\n**Video URL:** https://www.youtube.com/watch?v=abc123\n"
        self.assertEqual(
            miadi_review.extract_youtube_url(content),
            "https://www.youtube.com/watch?v=abc123",
        )

    def test_normalizes_media_review_wrapper_in_first_h1(self):
        content = (
            "```md\n# Media-Review: Hidden\n```\n"
            "# Media-Review: Pi to Pi: Two-Way Agent Orchestration\n\nBody\n"
        )
        normalized, title = miadi_review.normalize_import_markdown(content)
        self.assertEqual(title, "Pi to Pi: Two-Way Agent Orchestration")
        self.assertIn("# Media-Review: Hidden", normalized)
        self.assertIn("# Pi to Pi: Two-Way Agent Orchestration\n", normalized)

    def test_resolves_agent_style_path(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "review.md"
            path.write_text("hello", encoding="utf-8")
            self.assertEqual(miadi_review.resolve_path(f"@{path}"), path)

    def test_import_dry_run_does_not_require_token_or_network(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "review.md"
            path.write_text(
                "# Review\n\n**Video URL:** https://youtu.be/abc123\n",
                encoding="utf-8",
            )
            args = argparse.Namespace(
                base_url=miadi_review.DEFAULT_BASE_URL,
                timeout=10.0,
                command="import-markdown",
                file=str(path),
                url=None,
                dry_run=True,
            )
            with mock.patch.dict(os.environ, {}, clear=True), mock.patch.object(
                miadi_review.urllib.request, "urlopen"
            ) as urlopen:
                result = miadi_review.run(args)
            self.assertTrue(result["dry_run"])
            self.assertFalse(result["network_request_sent"])
            self.assertEqual(result["request_fields"], ["url", "markdown"])
            urlopen.assert_not_called()

    def test_live_import_posts_markdown_to_direct_import_endpoint(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "review.md"
            content = "# Media-Review: Review\n\n**Video URL:** https://youtu.be/abc123\n"
            path.write_text(content, encoding="utf-8")
            args = argparse.Namespace(
                base_url=miadi_review.DEFAULT_BASE_URL,
                timeout=10.0,
                command="import-markdown",
                file=str(path),
                url=None,
                dry_run=False,
            )
            with mock.patch.dict(
                os.environ, {"MIADI_REVIEW_TOKEN": "test-token"}, clear=True
            ), mock.patch.object(
                miadi_review.urllib.request,
                "urlopen",
                side_effect=[
                    FakeResponse(
                        {
                            "id": "review-id",
                            "url": f"{miadi_review.DEFAULT_BASE_URL}/review/review-id",
                            "version": 1,
                            "reused": False,
                        }
                    ),
                    FakeResponse({}),
                ],
            ) as urlopen:
                result = miadi_review.run(args)

            self.assertEqual(result["id"], "review-id")
            self.assertTrue(result["public_url_verified"])
            request = urlopen.call_args_list[0].args[0]
            self.assertEqual(request.method, "POST")
            self.assertEqual(request.full_url, f"{miadi_review.DEFAULT_BASE_URL}/api/reviews/import")
            self.assertEqual(
                json.loads(request.data.decode("utf-8")),
                {
                    "url": "https://youtu.be/abc123",
                    "markdown": "# Review\n\n**Video URL:** https://youtu.be/abc123\n",
                },
            )
            self.assertEqual(
                request.get_header("Authorization"), "Bearer test-token"
            )

    def test_diver_ready_puts_the_flag_with_who_and_which_version(self):
        review_id = "6a2b5b59-b04c-4068-886f-01b1797da455"
        with mock.patch.dict(
            os.environ, {"MIADI_REVIEW_TOKEN": "test-token"}, clear=True
        ), mock.patch.object(
            miadi_review.urllib.request,
            "urlopen",
            return_value=FakeResponse({"id": review_id, "diver_ready_version": 3}),
        ) as urlopen:
            result = miadi_review.set_diver_ready(
                miadi_review.DEFAULT_BASE_URL, review_id, True, version=3, by="Kherix", timeout=10.0
            )
        self.assertEqual(result["diver_ready_version"], 3)
        request = urlopen.call_args.args[0]
        self.assertEqual(request.method, "PUT")
        self.assertTrue(request.full_url.endswith(f"/api/reviews/{review_id}/diver"))
        self.assertEqual(json.loads(request.data), {"ready": True, "by": "Kherix", "version": 3})
        with self.assertRaises(miadi_review.ClientError):
            miadi_review.set_diver_ready(miadi_review.DEFAULT_BASE_URL, "nope", True, version=None, by=None, timeout=1.0)

    def test_workflow_signs_the_event_the_factory_checks(self):
        import hashlib
        import hmac

        review_id = "a425d070-fc40-43a1-8a26-024a290e8c95"
        public = FakeResponse({"id": review_id, "latest_version": 2, "title": "Tide Cockpit", "video_url": "https://youtu.be/8C08qABRkhQ"})
        factory = FakeResponse({"dryRun": True, "state": "queued", "kind": "ui-screenwalk"})
        with mock.patch.dict(
            os.environ, {"MIADI_FACTORY_WEBHOOK_SECRET": "s3cret"}, clear=True
        ), mock.patch.object(miadi_review.urllib.request, "urlopen", side_effect=[public, factory]) as urlopen:
            result = miadi_review.request_workflow(
                miadi_review.DEFAULT_BASE_URL, "http://127.0.0.1:3335", review_id, "ui-screenwalk",
                version=None, by="Mia", withdraw=False, dry_run=True, timeout=5.0,
            )
        self.assertEqual(result["state"], "queued")
        request = urlopen.call_args_list[1].args[0]
        self.assertEqual(request.full_url, "http://127.0.0.1:3335/api/factory/review-workflow")
        self.assertEqual(request.method, "POST")
        body = json.loads(request.data)
        self.assertEqual(body["event"], "review.workflow_requested")
        self.assertEqual(body["kind"], "ui-screenwalk")
        self.assertEqual(body["review"], {"id": review_id, "version": 2, "title": "Tide Cockpit", "video_url": "https://youtu.be/8C08qABRkhQ"})
        self.assertEqual(body["requested_by"], {"kind": "agent", "name": "Mia"})
        expected = hmac.new(b"s3cret", request.data, hashlib.sha256).hexdigest()
        self.assertEqual(request.get_header("X-miadi-signature"), f"sha256={expected}")
        self.assertEqual(request.get_header("X-miadi-dry-run"), "1")
        self.assertNotIn("s3cret", json.dumps(result))
        with self.assertRaises(miadi_review.ClientError):
            miadi_review.request_workflow(
                miadi_review.DEFAULT_BASE_URL, "http://127.0.0.1:3335", review_id, "UI walk; run",
                version=None, by=None, withdraw=False, dry_run=True, timeout=1.0,
            )

    def test_workflow_secret_comes_from_the_factory_env_file(self):
        with tempfile.TemporaryDirectory() as directory:
            env_file = Path(directory) / ".env"
            env_file.write_text("MIADI_FACTORY_WEBHOOK_SECRET='from-file'\n", encoding="utf-8")
            with mock.patch.dict(os.environ, {"MIADI_SRC": directory, "MIADI_REVIEW_ENV_FILE": str(Path(directory) / "none")}, clear=True):
                self.assertEqual(miadi_review.require_factory_secret(), "from-file")
            with mock.patch.dict(os.environ, {"MIADI_FACTORY_ENV_FILE": str(Path(directory) / "none")}, clear=True):
                with self.assertRaises(miadi_review.ClientError):
                    miadi_review.require_factory_secret()

    def test_delete_requires_exact_confirmation_and_uses_delete_endpoint(self):
        review_id = "ed847495-ff08-43c0-905d-6ca6af43991f"
        with mock.patch.dict(
            os.environ, {"MIADI_REVIEW_TOKEN": "test-token"}, clear=True
        ), mock.patch.object(
            miadi_review.urllib.request,
            "urlopen",
            return_value=FakeResponse(
                {"deleted": True, "id": review_id, "versions_deleted": 2}
            ),
        ) as urlopen:
            result = miadi_review.delete_review(
                miadi_review.DEFAULT_BASE_URL,
                review_id,
                review_id,
                timeout=10.0,
            )
        self.assertTrue(result["deleted"])
        self.assertEqual(result["versions_deleted"], 2)
        request = urlopen.call_args.args[0]
        self.assertEqual(request.method, "DELETE")
        self.assertEqual(
            request.full_url,
            f"{miadi_review.DEFAULT_BASE_URL}/api/reviews/{review_id}",
        )

        with self.assertRaises(miadi_review.ClientError):
            miadi_review.delete_review(
                miadi_review.DEFAULT_BASE_URL,
                review_id,
                "wrong-id",
                timeout=10.0,
            )

    def test_incomplete_create_is_not_reported_as_success(self):
        with mock.patch.object(
            miadi_review,
            "request_json",
            return_value={
                "id": "pending-id",
                "url": f"{miadi_review.DEFAULT_BASE_URL}/review/pending-id",
                "version": 0,
            },
        ):
            with self.assertRaises(miadi_review.ClientError) as context:
                miadi_review.create_complete_review(
                    miadi_review.DEFAULT_BASE_URL,
                    {"url": "https://youtu.be/abc123"},
                    timeout=10.0,
                    attempts=1,
                )
        self.assertIn("did not complete", str(context.exception))

    def test_query_searches_review_metadata(self):
        reviews = [
            {"id": "one", "title": "WebRTC Architecture", "channel": "Example"},
            {"id": "two", "title": "Databases", "channel": "Other"},
        ]
        with mock.patch.object(miadi_review, "list_all_reviews", return_value=reviews):
            result = miadi_review.query_reviews(
                miadi_review.DEFAULT_BASE_URL,
                "webrtc",
                page_size=50,
                timeout=10.0,
            )
        self.assertEqual(result["count"], 1)
        self.assertEqual(result["reviews"][0]["id"], "one")

    def test_search_uses_server_search_endpoint(self):
        with mock.patch.dict(
            os.environ, {"MIADI_REVIEW_TOKEN": "test-token"}, clear=True
        ), mock.patch.object(
            miadi_review.urllib.request,
            "urlopen",
            return_value=FakeResponse(
                {"query": "web rtc", "count": 1, "results": [{"id": "one"}]}
            ),
        ) as urlopen:
            result = miadi_review.search_reviews(
                miadi_review.DEFAULT_BASE_URL, " web rtc ", limit=5, timeout=10.0
            )
        self.assertEqual(result["results"][0]["id"], "one")
        request = urlopen.call_args.args[0]
        self.assertEqual(request.method, "GET")
        self.assertEqual(
            request.full_url,
            f"{miadi_review.DEFAULT_BASE_URL}/api/reviews/search?q=web+rtc&limit=5",
        )
        with self.assertRaises(miadi_review.ClientError):
            miadi_review.search_reviews(
                miadi_review.DEFAULT_BASE_URL, "  ", limit=5, timeout=10.0
            )

    def test_download_all_defaults_to_latest_markdown_and_manifest(self):
        def fake_request(base_url, method, path, **kwargs):
            if path.startswith("/api/reviews?"):
                return {
                    "count": 2,
                    "reviews": [
                        {"id": "review-a", "title": "A"},
                        {"id": "review-b", "title": None},
                    ],
                }
            if path == "/api/reviews/review-a":
                return {
                    "id": "review-a",
                    "title": "A",
                    "video_url": "https://youtu.be/a",
                    "latest_version": 2,
                    "versions": [
                        {"version": 2, "title": "Architecting: Agentic Software!", "markdown": "# A v2\n"},
                        {"version": 1, "title": "Architecting: Agentic Software!", "markdown": "# A v1\n"},
                    ],
                }
            if path == "/api/reviews/review-b":
                return {
                    "id": "review-b",
                    "title": None,
                    "latest_version": 0,
                    "versions": [],
                }
            self.fail(f"unexpected path: {path}")

        with tempfile.TemporaryDirectory() as directory, mock.patch.object(
            miadi_review, "request_json", side_effect=fake_request
        ):
            cache = Path(directory) / "cache"
            manifest = miadi_review.download_all_reviews(
                miadi_review.DEFAULT_BASE_URL,
                cache,
                page_size=50,
                timeout=10.0,
            )
            latest = cache / "Architecting_Agentic_Software.review-a.latest.md"
            expected_url = f"{miadi_review.DEFAULT_BASE_URL}/review/review-a"
            expected_footer = (
                "\n---\n\n## Online Review\n\n"
                f"[Architecting: Agentic Software!]({expected_url})\n"
            )
            self.assertEqual(latest.read_text(), f"# A v2\n{expected_footer}")
            self.assertEqual(list(cache.glob("*.v*.md")), [])
            self.assertEqual(list(cache.glob("*/*.md")), [])
            self.assertTrue((cache / "manifest.json").is_file())
            self.assertEqual(manifest["download_mode"], "latest-only")
            self.assertEqual(manifest["cache_dir"], ".")
            self.assertEqual(manifest["review_count"], 2)
            self.assertEqual(manifest["markdown_file_count"], 1)
            self.assertEqual(manifest["pending_review_count"], 1)
            review_a = next(item for item in manifest["reviews"] if item["id"] == "review-a")
            self.assertEqual(review_a["latest_version"], 2)
            self.assertEqual(review_a["markdown_files"], [latest.name])
            self.assertEqual(manifest["export_directory"], str(cache.resolve()))
            self.assertEqual(manifest["cd_command"], f"cd {cache.resolve()}")
            self.assertEqual(
                manifest["manifest_path"], str((cache / "manifest.json").resolve())
            )
            self.assertEqual(
                manifest["exported_markdown_files"], [str(latest.resolve())]
            )

    def test_download_all_versions_writes_latest_and_numbered_files(self):
        detail = {
            "id": "review-a",
            "title": "A",
            "latest_version": 2,
            "versions": [
                {"version": 2, "title": "A", "markdown": "# A v2\n"},
                {"version": 1, "title": "A", "markdown": "# A v1\n"},
            ],
        }

        def fake_request(base_url, method, path, **kwargs):
            if path.startswith("/api/reviews?"):
                return {"count": 1, "reviews": [{"id": "review-a"}]}
            if path == "/api/reviews/review-a":
                return detail
            self.fail(f"unexpected path: {path}")

        with tempfile.TemporaryDirectory() as directory, mock.patch.object(
            miadi_review, "request_json", side_effect=fake_request
        ):
            cache = Path(directory) / "cache"
            manifest = miadi_review.download_all_reviews(
                miadi_review.DEFAULT_BASE_URL,
                cache,
                page_size=50,
                timeout=10.0,
                all_versions=True,
            )
            expected = {
                "A.review-a.latest.md",
                "A.review-a.v1.md",
                "A.review-a.v2.md",
            }
            self.assertEqual({path.name for path in cache.glob("*.md")}, expected)
            self.assertEqual(manifest["download_mode"], "all-versions")
            self.assertEqual(manifest["markdown_file_count"], 3)
            self.assertEqual(
                set(manifest["reviews"][0]["markdown_files"]), expected
            )

    def test_clean_older_versions_is_scoped_to_review_and_keeps_latest_number(self):
        detail = {
            "id": "review-a",
            "title": "Current title",
            "latest_version": 3,
            "versions": [
                {"version": 3, "title": "Current title", "markdown": "# A v3\n"},
                {"version": 2, "title": "Old title", "markdown": "# A v2\n"},
            ],
        }

        def fake_request(base_url, method, path, **kwargs):
            if path.startswith("/api/reviews?"):
                return {"count": 1, "reviews": [{"id": "review-a"}]}
            if path == "/api/reviews/review-a":
                return detail
            self.fail(f"unexpected path: {path}")

        with tempfile.TemporaryDirectory() as directory, mock.patch.object(
            miadi_review, "request_json", side_effect=fake_request
        ):
            cache = Path(directory) / "cache"
            cache.mkdir()
            old_v1 = cache / "Old_title.review-a.v1.md"
            old_v2 = cache / "Old_title.review-a.v2.md"
            current_v3 = cache / "Current_title.review-a.v3.md"
            stale_latest = cache / "Old_title.review-a.latest.md"
            unrelated = cache / "Other.review-z.v1.md"
            for path in (old_v1, old_v2, current_v3, stale_latest, unrelated):
                path.write_text("old", encoding="utf-8")

            manifest = miadi_review.download_all_reviews(
                miadi_review.DEFAULT_BASE_URL,
                cache,
                page_size=50,
                timeout=10.0,
                clean_older_versions=True,
            )

            self.assertFalse(old_v1.exists())
            self.assertFalse(old_v2.exists())
            self.assertFalse(stale_latest.exists())
            self.assertTrue(current_v3.exists())
            self.assertTrue(unrelated.exists())
            self.assertTrue((cache / "Current_title.review-a.latest.md").exists())
            self.assertEqual(
                set(manifest["cleaned_markdown_files"]),
                {old_v1.name, old_v2.name, stale_latest.name},
            )

    def test_cached_markdown_url_section_is_added_once(self):
        cached = miadi_review.cached_markdown_with_url(
            "# Review\r\n\r\nBody\r\n",
            "Article [One]",
            "https://example.test/review/id",
        )
        self.assertNotIn("\r", cached)
        self.assertEqual(cached.count("## Online Review"), 1)
        self.assertTrue(
            cached.endswith(
                "[Article \\[One\\]](https://example.test/review/id)\n"
            )
        )

    def test_safe_filename_title_is_ascii_and_underscore_separated(self):
        self.assertEqual(
            miadi_review.safe_filename_title("Café / Agentic: Engineering?"),
            "Cafe_Agentic_Engineering",
        )

    def test_download_rejects_path_traversal_id(self):
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(
            miadi_review,
            "request_json",
            return_value={"count": 1, "reviews": [{"id": "../escape"}]},
        ):
            with self.assertRaises(miadi_review.ClientError):
                miadi_review.download_all_reviews(
                    miadi_review.DEFAULT_BASE_URL,
                    Path(directory) / "cache",
                    page_size=50,
                    timeout=10.0,
                )

    def test_loads_token_from_dotenv_without_executing_it(self):
        with tempfile.TemporaryDirectory() as directory:
            env_file = Path(directory) / ".env"
            env_file.write_text(
                "IGNORED=value\nexport MIADI_REVIEW_TOKEN=“dotenv-token”\n",
                encoding="utf-8",
            )
            with mock.patch.dict(
                os.environ,
                {"MIADI_REVIEW_ENV_FILE": str(env_file)},
                clear=True,
            ):
                self.assertEqual(miadi_review.require_token(), "dotenv-token")

    def test_process_environment_token_precedes_dotenv(self):
        with tempfile.TemporaryDirectory() as directory:
            env_file = Path(directory) / ".env"
            env_file.write_text(
                "MIADI_REVIEW_TOKEN=dotenv-token\n",
                encoding="utf-8",
            )
            with mock.patch.dict(
                os.environ,
                {
                    "MIADI_REVIEW_TOKEN": "process-token",
                    "MIADI_REVIEW_ENV_FILE": str(env_file),
                },
                clear=True,
            ):
                self.assertEqual(miadi_review.require_token(), "process-token")

    def test_rejects_non_ascii_token_without_disclosing_it(self):
        with mock.patch.dict(
            os.environ, {"MIADI_REVIEW_TOKEN": "“secret”"}, clear=True
        ):
            with self.assertRaises(miadi_review.ClientError) as context:
                miadi_review.require_token()
        self.assertIn("non-ASCII", str(context.exception))
        self.assertNotIn("secret", str(context.exception))

    def test_transcript_absent_is_reported_not_raised(self):
        review_id = "ed847495-ff08-43c0-905d-6ca6af43991f"
        absent = miadi_review.ClientError(
            'Miadi Review API returned HTTP 404: {"id":"x","has_transcript":false}'
        )
        with mock.patch.object(miadi_review, "request_json", side_effect=absent):
            result = miadi_review.get_transcript(
                miadi_review.DEFAULT_BASE_URL, review_id, timeout=10.0
            )
        self.assertEqual(result, {"id": review_id, "has_transcript": False})

        missing = miadi_review.ClientError(
            'Miadi Review API returned HTTP 404: {"error":"Review not found."}'
        )
        with mock.patch.object(miadi_review, "request_json", side_effect=missing):
            with self.assertRaises(miadi_review.ClientError):
                miadi_review.get_transcript(
                    miadi_review.DEFAULT_BASE_URL, review_id, timeout=10.0
                )

    def test_transcript_file_is_posted_and_written_out(self):
        review_id = "ed847495-ff08-43c0-905d-6ca6af43991f"
        stored = {
            "id": review_id,
            "has_transcript": True,
            "created": True,
            "transcript": "[00:01] hello",
            "transcript_source": "provided",
        }
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(
            miadi_review, "request_json", return_value=dict(stored)
        ) as request:
            source = Path(directory) / "t.md"
            source.write_text("[00:01] hello", encoding="utf-8")
            out = Path(directory) / "out.txt"
            args = miadi_review.build_parser().parse_args(
                ["transcript", review_id, "--file", str(source), "--out", str(out)]
            )
            result = miadi_review.run(args)
            self.assertEqual(out.read_text(encoding="utf-8"), "[00:01] hello")
        self.assertNotIn("transcript", result)
        self.assertEqual(result["transcript_file"], str(out.resolve()))
        method, path = request.call_args.args[1:3]
        self.assertEqual((method, path), ("POST", f"/api/reviews/{review_id}/transcript"))
        self.assertEqual(request.call_args.kwargs["payload"], {"transcript": "[00:01] hello"})

    def test_add_version_from_stored_transcript(self):
        review_id = "ed847495-ff08-43c0-905d-6ca6af43991f"
        calls = []

        def fake_request(base_url, method, path, **kwargs):
            calls.append((method, path, kwargs.get("payload")))
            if path.endswith("/transcript"):
                return {"id": review_id, "has_transcript": True, "transcript": "words"}
            return {"id": review_id, "version": 3}

        with mock.patch.object(miadi_review, "request_json", side_effect=fake_request):
            args = miadi_review.build_parser().parse_args(
                ["add-version", review_id, "--stored-transcript"]
            )
            miadi_review.run(args)
        self.assertEqual(
            calls[-1],
            ("POST", f"/api/reviews/{review_id}/versions", {"transcript": "words"}),
        )

    def test_status_reads_sections_and_names_next_step(self):
        ids = [
            "ed847495-ff08-43c0-905d-6ca6af43991f",
            "80f50d5b-d5f3-4c82-a6b5-5302db559f5a",
        ]
        details = {
            ids[0]: {
                "id": ids[0],
                "url": "u0",
                "has_transcript": True,
                "versions": [
                    {"version": 1, "title": "Old", "markdown": "# A\n"},
                    {"version": 2, "title": "A", "markdown": "# A\n## Academic Fields\n## Sources\n"},
                ],
            },
            ids[1]: {
                "id": ids[1],
                "url": "u1",
                "versions": [
                    {
                        "version": 4,
                        "title": "B",
                        "markdown": "## Academic Fields\n## Related Review\n## Internal Usage\n## Definitions\n## Sources\n",
                    }
                ],
            },
        }

        def fake_request(base_url, method, path, **kwargs):
            return details[path.rsplit("/", 1)[-1]]

        with mock.patch.object(miadi_review, "request_json", side_effect=fake_request):
            args = miadi_review.build_parser().parse_args(
                ["status", f"{ids[0]},{ids[1]}", ids[0], "not-an-id"]
            )
            result = miadi_review.run(args)
        self.assertEqual(result["count"], 3)
        first, second, bad = result["reviews"]
        self.assertEqual(first["latest_version"], 2)
        self.assertEqual(first["title"], "A")
        self.assertTrue(first["has_transcript"])
        self.assertEqual(first["next_step"], "step 3: miadi-review-internal-usage")
        self.assertEqual(first["reference"], f"miadi-review:{ids[0]}")
        self.assertTrue(all(second["sections"].values()))
        self.assertTrue(second["next_step"].startswith("enriched"))
        self.assertIn("error", bad)

    def test_rejects_non_youtube_url(self):
        with self.assertRaises(miadi_review.ClientError):
            miadi_review.validate_youtube_url("https://example.com/video")

    def test_rejects_insecure_remote_base_url(self):
        with self.assertRaises(miadi_review.ClientError):
            miadi_review.validate_base_url("http://example.com")


if __name__ == "__main__":
    unittest.main()
