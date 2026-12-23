import unittest
from unittest.mock import patch

import app as ai_app
from app import RequestFeatures, score


class StubClassifier:
    classes_ = [0, 1]


class StubModel:
    named_steps = {"classifier": StubClassifier()}

    def predict_proba(self, frame):
        if "request_text" not in frame.columns:
            raise AssertionError("request text was not passed to the classifier")
        return [[0.8, 0.2]]


def features(request_text="GET /api/products"):
    return RequestFeatures(
        path_length=9,
        query_length=0,
        query_param_count=0,
        header_count=3,
        user_agent_length=15,
        request_body_bytes=0,
        interarrival_ms=100,
        requests_last_10s=1,
        request_text=request_text,
    )


class ScoreTests(unittest.TestCase):
    def test_known_attack_signature_hard_blocks_before_model(self):
        with (
            patch.object(ai_app, "rate_limit_threshold", 0.5),
            patch.object(ai_app, "block_threshold", 0.9),
        ):
            result = score(features("GET /api/products?search=%3Cscript%3E"))

        self.assertEqual(result["decision"], "BLOCK")
        self.assertEqual(result["detection_source"], "signature")
        self.assertEqual(result["signature"], "cross_site_scripting")

    def test_unexpected_query_shape_hits_fixed_rate_limit_guardrail(self):
        unusual = features()
        unusual.query_param_count = 9

        with (
            patch.object(ai_app, "rate_limit_threshold", 0.5),
            patch.object(ai_app, "block_threshold", 0.9),
        ):
            result = score(unusual)

        self.assertEqual(result["decision"], "RATE LIMIT")
        self.assertEqual(result["detection_source"], "query_guardrail")

    def test_short_burst_hits_fixed_rate_limit_guardrail(self):
        burst = features()
        burst.requests_last_10s = 6
        burst.interarrival_ms = 50

        with (
            patch.object(ai_app, "rate_limit_threshold", 0.5),
            patch.object(ai_app, "block_threshold", 0.9),
        ):
            result = score(burst)

        self.assertEqual(result["decision"], "RATE LIMIT")
        self.assertEqual(result["detection_source"], "burst_guardrail")

    def test_normal_request_uses_text_aware_classifier(self):
        with (
            patch.object(ai_app, "model", StubModel()),
            patch.object(ai_app, "rate_limit_threshold", 0.5),
            patch.object(ai_app, "block_threshold", 0.9),
        ):
            result = score(features())

        self.assertEqual(result["decision"], "ALLOW")
        self.assertEqual(result["detection_source"], "model")


if __name__ == "__main__":
    unittest.main()
