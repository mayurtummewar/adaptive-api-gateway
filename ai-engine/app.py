import json
import math
from pathlib import Path

import joblib
import pandas as pd
import sklearn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from signatures import detect_attack_signature


BASE_DIR = Path(__file__).resolve().parent
ARTIFACTS = BASE_DIR / "artifacts"


FEATURES = [
    "path_length",
    "query_length",
    "query_param_count",
    "header_count",
    "user_agent_length",
    "request_body_bytes",
    "interarrival_ms",
    "requests_last_10s",
]
TEXT_FEATURE = "request_text"
MODEL_NAME = "body-aware-logistic-v2"
UNEXPECTED_QUERY_LIMIT = 8
BURST_REQUEST_LIMIT = 6
BURST_INTERVAL_MS = 100


class RequestFeatures(BaseModel):
    path_length: float = Field(ge=0)
    query_length: float = Field(ge=0)
    query_param_count: float = Field(ge=0)
    header_count: float = Field(ge=0)
    user_agent_length: float = Field(ge=0)
    request_body_bytes: float = Field(ge=0)
    interarrival_ms: float = Field(ge=0)
    requests_last_10s: float = Field(ge=0)
    request_text: str = Field(default="", max_length=16_384)


app = FastAPI(title="AI API Security Service", version="0.2.0")

model = None
rate_limit_threshold = None
block_threshold = None


@app.on_event("startup")
def load_artifacts():
    global model, rate_limit_threshold, block_threshold

    with (ARTIFACTS / "classifier_metadata.json").open(
        encoding="utf-8"
    ) as file:
        metadata = json.load(file)

    if (
        metadata["features"] != FEATURES
        or metadata.get("text_feature") != TEXT_FEATURE
        or set(metadata.get("classes", [])) != {"ALLOW", "SUSPICIOUS"}
    ):
        raise RuntimeError("Model feature order does not match API.")

    artifact_version = metadata.get("scikit_learn_version")
    if artifact_version != sklearn.__version__:
        raise RuntimeError(
            "Classifier scikit-learn version mismatch: "
            f"artifact uses {artifact_version!r}, runtime uses {sklearn.__version__!r}."
        )

    model = joblib.load(ARTIFACTS / "classifier.joblib")
    rate_limit_threshold = float(metadata["rate_limit_threshold"])
    block_threshold = float(metadata["block_threshold"])


@app.get("/health")
def health():
    return {
        "status": "healthy" if model is not None else "not_ready",
        "model_loaded": model is not None,
        "model": MODEL_NAME,
    }


@app.post("/score")
def score(features: RequestFeatures):
    values = features.model_dump()

    if not all(math.isfinite(values[name]) for name in FEATURES):
        raise HTTPException(
            status_code=422,
            detail="Features must be finite numbers.",
        )

    signature = detect_attack_signature(values[TEXT_FEATURE])
    if signature:
        return {
            "anomaly_score": 1.0,
            "suspicious_probability": 1.0,
            "rate_limit_threshold": rate_limit_threshold,
            "block_threshold": block_threshold,
            "anomalous": True,
            "decision": "BLOCK",
            "detection_source": "signature",
            "signature": signature,
            "model": MODEL_NAME,
        }

    if values["query_param_count"] > UNEXPECTED_QUERY_LIMIT:
        return {
            "anomaly_score": 1.0,
            "suspicious_probability": 1.0,
            "rate_limit_threshold": rate_limit_threshold,
            "block_threshold": block_threshold,
            "anomalous": True,
            "decision": "RATE LIMIT",
            "detection_source": "query_guardrail",
            "signature": None,
            "model": MODEL_NAME,
        }

    if (
        values["requests_last_10s"] >= BURST_REQUEST_LIMIT
        and values["interarrival_ms"] < BURST_INTERVAL_MS
    ):
        return {
            "anomaly_score": 1.0,
            "suspicious_probability": 1.0,
            "rate_limit_threshold": rate_limit_threshold,
            "block_threshold": block_threshold,
            "anomalous": True,
            "decision": "RATE LIMIT",
            "detection_source": "burst_guardrail",
            "signature": None,
            "model": MODEL_NAME,
        }

    ordered_values = pd.DataFrame(
        [{
            **{name: values[name] for name in FEATURES},
            TEXT_FEATURE: values[TEXT_FEATURE],
        }],
        columns=[*FEATURES, TEXT_FEATURE],
    )
    classifier_classes = model.named_steps["classifier"].classes_
    suspicious_index = list(classifier_classes).index(1)
    suspicious_probability = float(
        model.predict_proba(ordered_values)[0][suspicious_index]
    )

    if suspicious_probability >= block_threshold:
        decision = "BLOCK"
    elif suspicious_probability >= rate_limit_threshold:
        decision = "RATE LIMIT"
    else:
        decision = "ALLOW"

    return {
        "anomaly_score": round(suspicious_probability, 6),
        "suspicious_probability": round(suspicious_probability, 6),
        "rate_limit_threshold": rate_limit_threshold,
        "block_threshold": block_threshold,
        "anomalous": decision != "ALLOW",
        "decision": decision,
        "detection_source": "model",
        "signature": None,
        "model": MODEL_NAME,
    }
