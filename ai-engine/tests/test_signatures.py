import unittest

from signatures import detect_attack_signature


class AttackSignatureTests(unittest.TestCase):
    def test_detects_encoded_and_inert_attack_markers(self):
        cases = {
            "search=%27+OR+1%3D1+--": "sql_injection",
            "description=%3Cscript%3Ealert(1)%3C%2Fscript%3E": "cross_site_scripting",
            "search=..%2F..%2Fetc%2Fpasswd": "path_traversal",
            "description=%3B+whoami": "command_injection",
            '{"role":"admin","is_admin":true}': "privilege_escalation",
        }
        for request_text, expected in cases.items():
            with self.subTest(request_text=request_text):
                self.assertEqual(detect_attack_signature(request_text), expected)

    def test_does_not_flag_ordinary_catalog_searches(self):
        self.assertIsNone(
            detect_attack_signature(
                'GET /api/products?search=canvas+backpack {"category":"Bags"}'
            )
        )


if __name__ == "__main__":
    unittest.main()
