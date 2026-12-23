import unittest

from generate_traffic import redact


class RedactionTests(unittest.TestCase):
    def test_redacts_sensitive_fields_recursively(self):
        payload = {
            "email": "synthetic@example.com",
            "access_token": "synthetic-token",
            "profile": {"password": "synthetic-password", "name": "Synthetic Shopper"},
            "product": {"name": "Canvas Backpack"},
        }

        self.assertEqual(
            redact(payload),
            {
                "email": "[REDACTED]",
                "access_token": "[REDACTED]",
                "profile": {
                    "password": "[REDACTED]",
                    "name": "Synthetic Shopper",
                },
                "product": {"name": "Canvas Backpack"},
            },
        )


if __name__ == "__main__":
    unittest.main()
