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

    def test_download_all_writes_versioned_markdown_and_manifest(self):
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
                    "latest_version": 0,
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
            v1 = cache / "Architecting_Agentic_Software.review-a.v1.md"
            v2 = cache / "Architecting_Agentic_Software.review-a.v2.md"
            expected_url = f"{miadi_review.DEFAULT_BASE_URL}/review/review-a"
            expected_footer = (
                "\n---\n\n## Online Review\n\n"
                f"[Architecting: Agentic Software!]({expected_url})\n"
            )
            self.assertEqual(v1.read_text(), f"# A v1\n{expected_footer}")
            self.assertEqual(v2.read_text(), f"# A v2\n{expected_footer}")
            self.assertEqual(list(cache.glob("*/*.md")), [])
            self.assertTrue((cache / "manifest.json").is_file())
            self.assertEqual(manifest["review_count"], 2)
            self.assertEqual(manifest["markdown_file_count"], 2)
            self.assertEqual(manifest["pending_review_count"], 1)
            review_a = next(item for item in manifest["reviews"] if item["id"] == "review-a")
            self.assertEqual(review_a["latest_version"], 2)
            self.assertEqual(manifest["export_directory"], str(cache.resolve()))
            self.assertEqual(manifest["cd_command"], f"cd {cache.resolve()}")
            self.assertEqual(
                manifest["manifest_path"], str((cache / "manifest.json").resolve())
            )
            self.assertEqual(
                set(manifest["exported_markdown_files"]),
                {str(v1.resolve()), str(v2.resolve())},
            )

    def test_cached_markdown_url_section_is_added_once(self):
        cached = miadi_review.cached_markdown_with_url(
            "# Review\n", "Article [One]", "https://example.test/review/id"
        )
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

    def test_rejects_non_ascii_token_without_disclosing_it(self):
        with mock.patch.dict(
            os.environ, {"MIADI_REVIEW_TOKEN": "“secret”"}, clear=True
        ):
            with self.assertRaises(miadi_review.ClientError) as context:
                miadi_review.require_token()
        self.assertIn("non-ASCII", str(context.exception))
        self.assertNotIn("secret", str(context.exception))

    def test_rejects_non_youtube_url(self):
        with self.assertRaises(miadi_review.ClientError):
            miadi_review.validate_youtube_url("https://example.com/video")

    def test_rejects_insecure_remote_base_url(self):
        with self.assertRaises(miadi_review.ClientError):
            miadi_review.validate_base_url("http://example.com")


if __name__ == "__main__":
    unittest.main()
