import json
import os
from pathlib import Path

import joblib
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from signatures import detect_attack_signature


ROOT = Path(__file__).resolve().parent.parent
DATASET = Path(
    os.getenv("TRAFFIC_DATASET", str(ROOT / "traffic-generator" / "traffic_dataset.jsonl"))
)
ARTIFACTS = Path(__file__).resolve().parent / "artifacts"
TEXT_FEATURE = "request_text"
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
MODEL_FEATURES = [*FEATURES, TEXT_FEATURE]
RATE_LIMIT_THRESHOLD = 0.5
BLOCK_THRESHOLD = 0.99
MODEL_NAME = "body-aware-logistic-v2"


def load_dataset() -> tuple[pd.DataFrame, pd.Series, pd.Series, int]:
    if not DATASET.exists():
        raise FileNotFoundError(
            f"{DATASET} is missing. Start the local stack and run "
            "python traffic-generator/generate_traffic.py first."
        )

    records = [
        json.loads(line)
        for line in DATASET.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    if not records:
        raise ValueError("The generated traffic dataset is empty.")

    rows = []
    labels = []
    expected_actions = []
    signature_block_samples = 0
    for record in records:
        if record.get("label") not in {"normal", "suspicious"}:
            raise ValueError("Each traffic record must have a normal or suspicious label.")
        if record.get("expected_action") not in {"ALLOW", "RATE LIMIT", "BLOCK"}:
            raise ValueError("Each traffic record must have a supported expected action.")
        if (record["label"] == "normal") != (record["expected_action"] == "ALLOW"):
            raise ValueError("Traffic label and expected action are inconsistent.")

        features = record["features"]
        signature = detect_attack_signature(features[TEXT_FEATURE])
        if signature:
            if record["expected_action"] != "BLOCK":
                raise ValueError(
                    f"Signature {signature} was labeled {record['expected_action']} "
                    "instead of BLOCK."
                )
            signature_block_samples += 1
            continue

        rows.append({
            **{name: features[name] for name in FEATURES},
            TEXT_FEATURE: features[TEXT_FEATURE],
        })
        labels.append(int(record["label"] == "suspicious"))
        expected_actions.append(record["expected_action"])

    features_frame = pd.DataFrame(rows, columns=MODEL_FEATURES)
    labels_series = pd.Series(labels, name="suspicious")
    actions_series = pd.Series(expected_actions, name="expected_action")
    if labels_series.nunique() != 2 or labels_series.value_counts().min() < 4:
        raise ValueError(
            "Training requires at least four normal and four suspicious "
            "non-signature examples for a stratified held-out evaluation."
        )
    return features_frame, labels_series, actions_series, signature_block_samples


def build_model() -> Pipeline:
    preprocess = ColumnTransformer(
        transformers=[
            (
                "request_text",
                TfidfVectorizer(
                    analyzer="char",
                    ngram_range=(3, 5),
                    max_features=5000,
                    min_df=1,
                ),
                TEXT_FEATURE,
            ),
            ("numeric", StandardScaler(), FEATURES),
        ],
    )
    return Pipeline(
        steps=[
            ("features", preprocess),
            (
                "classifier",
                LogisticRegression(
                    class_weight="balanced",
                    max_iter=1000,
                    random_state=42,
                ),
            ),
        ]
    )


def action_for_probability(probability: float) -> str:
    if probability >= BLOCK_THRESHOLD:
        return "BLOCK"
    if probability >= RATE_LIMIT_THRESHOLD:
        return "RATE LIMIT"
    return "ALLOW"


def main():
    features, labels, expected_actions, signature_block_samples = load_dataset()
    X_train, X_test, y_train, y_test, _, expected_test = train_test_split(
        features,
        labels,
        expected_actions,
        test_size=0.25,
        random_state=42,
        stratify=labels,
    )

    evaluation_model = build_model()
    evaluation_model.fit(X_train, y_train)
    positive_index = list(evaluation_model.named_steps["classifier"].classes_).index(1)
    test_probabilities = evaluation_model.predict_proba(X_test)[:, positive_index]
    binary_predictions = (test_probabilities >= RATE_LIMIT_THRESHOLD).astype(int)
    predicted_actions = [
        action_for_probability(float(probability))
        for probability in test_probabilities
    ]

    print(f"Held-out samples: {len(y_test)}")
    print(f"Known-signature hard blocks excluded from ML: {signature_block_samples}")
    print("Held-out classification report (normal vs suspicious):")
    print(classification_report(
        y_test,
        binary_predictions,
        target_names=["normal", "suspicious"],
        zero_division=0,
    ))
    print("Held-out risk scores and actions:")
    for expected, probability, predicted in zip(
        expected_test, test_probabilities, predicted_actions
    ):
        print(
            f"expected={expected}, risk={float(probability):.4f}, "
            f"predicted={predicted}"
        )
    action_names = ["ALLOW", "RATE LIMIT", "BLOCK"]
    print("Held-out action confusion matrix (signature cases excluded):")
    action_matrix = confusion_matrix(expected_test, predicted_actions, labels=action_names)
    for action, row in zip(action_names, action_matrix.tolist()):
        print(f"{action}: {row}")

    final_model = build_model()
    final_model.fit(features, labels)
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    joblib.dump(final_model, ARTIFACTS / "classifier.joblib")
    (ARTIFACTS / "classifier_metadata.json").write_text(
        json.dumps(
            {
                "model": MODEL_NAME,
                "scikit_learn_version": sklearn.__version__,
                "features": FEATURES,
                "text_feature": TEXT_FEATURE,
                "classes": ["ALLOW", "SUSPICIOUS"],
                "training_samples": len(features),
                "normal_samples": int((labels == 0).sum()),
                "suspicious_samples": int((labels == 1).sum()),
                "signature_block_samples": signature_block_samples,
                "rate_limit_threshold": RATE_LIMIT_THRESHOLD,
                "block_threshold": BLOCK_THRESHOLD,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Trained final model on {len(features)} non-signature records.")
    print(f"Artifacts saved to: {ARTIFACTS}")


if __name__ == "__main__":
    main()
