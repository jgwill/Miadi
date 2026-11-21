import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import signature


class SignatureTest(unittest.TestCase):
    def test_mino_renders_in_both_languages(self):
        sig = signature.load("mino")
        en = signature.render(sig, "en", "t3-mino-2611211155")
        fr = signature.render(sig, "fr", "t3-mino-2611211155")
        self.assertTrue(en.startswith("-- \nMino · Miadi Factory\n"))
        self.assertIn("mino@jgwill.com", en)
        self.assertIn("the session that asked (t3-mino-2611211155).", en)
        self.assertIn("la séance qui a posé la question (t3-mino-2611211155).", fr)
        self.assertIn("by phone", en)

    def test_without_session_and_without_soon(self):
        sig = signature.load("mino")
        sig["soon"]["enabled"] = False
        text = signature.render(sig, "en")
        self.assertIn("the session that asked.", text)
        self.assertNotIn("phone", text)

    def test_message_id_names_the_session(self):
        mid = signature.message_id("mino@jgwill.com", "t3-mino-2611211155")
        self.assertTrue(mid.endswith(".t3-mino-2611211155@jgwill.com>"), mid)

    def test_refusals(self):
        with self.assertRaises(SystemExit):
            signature.load("../etc")
        with self.assertRaises(SystemExit):
            signature.load("nobody")
        with self.assertRaises(SystemExit):
            signature.check_session("a b;rm")
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, "x.json"), "w") as f:
                json.dump({"seat": "y", "address": "a@b.c", "display_name": "X", "role": "r", "about": "a", "reach": "r"}, f)
            with self.assertRaises(SystemExit):
                signature.load("x", root=d)


if __name__ == "__main__":
    unittest.main()
