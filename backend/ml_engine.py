"""
NAJAH-AI v5 — Moteur d'inference ML a deux axes

Axe 1 — Detection/Classification (etude comparative) :
  - Random Forest
  - XGBoost
  - SVM (Support Vector Machine)

Axe 2 — Prediction temporelle :
  - LSTM (Long Short-Term Memory)
  - Regression lineaire temporelle

Les modeles sont charges une seule fois au demarrage de Flask.
"""
import os
import sys
import json
import time
import logging
import numpy as np
import joblib

logger = logging.getLogger(__name__)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import cfg

MODEL_DIR = cfg.MODELS_DIR

# Features pour les modeles de detection
DETECTION_FEATURES = [
    "time_spent_min", "interactions", "quiz_score",
    "submissions", "logins", "forum_posts",
    "video_views", "resource_clicks", "week"
]

# ── Cache des modeles (charge une seule fois) ─────────────────
_models = {
    "rf":   {"clf": None, "reg": None, "le": None, "meta": {}},
    "xgb":  {"clf": None, "reg": None, "le": None, "meta": {}},
    "svm":  {"clf": None, "reg": None, "le": None, "meta": {}},
    "iso":  {"model": None},
    "lstm": {"model": None, "scaler": None, "meta": {}},
}
_loaded = {"detection": False, "lstm": False}
_metrics_cache = {}


def _model_path(name: str) -> str:
    return os.path.join(MODEL_DIR, name)


def load_detection_models() -> bool:
    """Charge les modeles de detection (RF, XGBoost, SVM + IsolationForest)."""
    if _loaded["detection"]:
        return True
    try:
        for key, prefix in [("rf", "rf"), ("xgb", "xgb"), ("svm", "svm")]:
            clf_path = _model_path(f"{prefix}_clf.pkl")
            reg_path = _model_path(f"{prefix}_reg.pkl")
            le_path  = _model_path(f"{prefix}_le.pkl")
            if not all(os.path.exists(p) for p in [clf_path, le_path]):
                logger.warning("Modele %s non trouve — lancez train_models.py", key)
                continue
            _models[key]["clf"] = joblib.load(clf_path)
            if os.path.exists(reg_path):
                _models[key]["reg"] = joblib.load(reg_path)
            _models[key]["le"]  = joblib.load(le_path)

        iso_path = _model_path("iso_anomaly.pkl")
        if os.path.exists(iso_path):
            _models["iso"]["model"] = joblib.load(iso_path)

        # Charger les metriques
        metrics_path = _model_path("metrics_comparison.json")
        if os.path.exists(metrics_path):
            with open(metrics_path, "r", encoding="utf-8") as f:
                _metrics_cache.update(json.load(f))

        _loaded["detection"] = True
        logger.info("Modeles de detection charges.")
        return True
    except Exception as e:
        logger.error("Erreur chargement modeles detection : %s", e)
        return False


def load_lstm_model() -> bool:
    """Charge le modele LSTM pour la prediction temporelle."""
    if _loaded["lstm"]:
        return True
    try:
        lstm_path   = _model_path("lstm_model.keras")
        scaler_path = _model_path("lstm_scaler.pkl")
        if not os.path.exists(lstm_path):
            logger.warning("Modele LSTM non trouve — lancez train_models.py")
            return False
        # Import TF ici pour eviter le chargement au demarrage
        from tensorflow import keras
        _models["lstm"]["model"] = keras.models.load_model(lstm_path)
        if os.path.exists(scaler_path):
            _models["lstm"]["scaler"] = joblib.load(scaler_path)
        _loaded["lstm"] = True
        logger.info("Modele LSTM charge.")
        return True
    except Exception as e:
        logger.error("Erreur chargement LSTM : %s", e)
        _models["lstm"]["meta"]["error"] = str(e)
        return False


def models_ready() -> dict:
    """Retourne le statut de disponibilite de chaque modele."""
    return {
        "rf":   _models["rf"]["clf"]  is not None,
        "xgb":  _models["xgb"]["clf"] is not None,
        "svm":  _models["svm"]["clf"] is not None,
        "lstm": _models["lstm"]["model"] is not None,
        "iso":  _models["iso"]["model"] is not None,
    }


def _features_to_array(features: dict) -> np.ndarray:
    """Convertit un dict de features en tableau numpy."""
    return np.array(
        [[float(features.get(f) or 0) for f in DETECTION_FEATURES]],
        dtype=float
    )


# ── AXE 1 : Detection / Classification ────────────────────────

def predict_detection(features: dict, model: str = "xgb") -> dict:
    """
    Predit le label et le score d'engagement pour un etudiant.
    model : 'rf' | 'xgb' | 'svm'
    Retourne : score, label, probabilities, confidence, anomaly, inference_time_ms
    """
    load_detection_models()

    m = _models.get(model)
    if not m or m["clf"] is None:
        return {"error": f"Modele '{model}' non disponible. Lancez train_models.py"}

    X   = _features_to_array(features)
    clf = m["clf"]
    le  = m["le"]

    t0        = time.time()
    label_enc = int(clf.predict(X)[0])
    label     = le.inverse_transform([label_enc])[0]
    proba     = clf.predict_proba(X)[0]
    infer_ms  = (time.time() - t0) * 1000

    # Score numerique (regresseur si disponible, sinon estime depuis label)
    if m["reg"] is not None:
        score = float(np.clip(m["reg"].predict(X)[0], 0, 100))
    else:
        label_score_map = {"Engage": 80.0, "Modere": 53.0, "A risque": 20.0}
        score = label_score_map.get(label, 50.0)

    # Anomalie (IsolationForest)
    anomaly = False
    iso_score = 0.0
    iso_model = _models["iso"]["model"]
    if iso_model is not None:
        iso_pred  = iso_model.predict(X)
        iso_score = float(iso_model.decision_function(X)[0])
        anomaly   = bool(iso_pred[0] == -1)

    proba_dict = {
        cls: round(float(p), 4)
        for cls, p in zip(le.classes_, proba)
    }

    return {
        "model":         model,
        "score":         round(score, 1),
        "label":         label,
        "probabilities": proba_dict,
        "confidence":    round(float(proba.max()), 4),
        "anomaly":       anomaly,
        "anomaly_score": round(iso_score, 4),
        "inference_ms":  round(infer_ms, 2),
    }


def compare_detection(features: dict) -> dict:
    """
    Execute les 3 modeles de detection en parallele et retourne une comparaison.
    Retourne : resultats RF + XGBoost + SVM
    """
    load_detection_models()
    results = {}
    for model_key in ["rf", "xgb", "svm"]:
        results[model_key] = predict_detection(features, model=model_key)
    return {
        "comparison": results,
        "features_used": DETECTION_FEATURES,
        "features_values": {f: features.get(f, 0) for f in DETECTION_FEATURES},
    }


def predict_batch(rows: list, model: str = "xgb") -> list:
    """
    Predit pour une liste d'etudiants.
    rows : liste de dicts avec les cles DETECTION_FEATURES + student_id
    """
    load_detection_models()
    m = _models.get(model)
    if not m or m["clf"] is None:
        return []

    ids = [r.get("student_id", i) for i, r in enumerate(rows)]
    X   = np.array(
        [[float(r.get(f) or 0) for f in DETECTION_FEATURES] for r in rows],
        dtype=float
    )

    le     = m["le"]
    labels = le.inverse_transform(m["clf"].predict(X))
    probas = m["clf"].predict_proba(X)
    scores = np.clip(m["reg"].predict(X), 0, 100) if m["reg"] else np.zeros(len(rows))

    iso_preds  = np.ones(len(rows))
    iso_scores = np.zeros(len(rows))
    if _models["iso"]["model"] is not None:
        iso_preds  = _models["iso"]["model"].predict(X)
        iso_scores = _models["iso"]["model"].decision_function(X)

    results = []
    for i, sid in enumerate(ids):
        results.append({
            "student_id":    sid,
            "score":         round(float(scores[i]), 1),
            "label":         str(labels[i]),
            "probabilities": {
                cls: round(float(p), 4)
                for cls, p in zip(le.classes_, probas[i])
            },
            "confidence":    round(float(probas[i].max()), 4),
            "anomaly":       bool(iso_preds[i] == -1),
            "anomaly_score": round(float(iso_scores[i]), 4),
        })
    return results


# ── AXE 2 : Prediction temporelle ─────────────────────────────

def predict_trajectory(sequence: list, weeks_ahead: int = 3) -> dict:
    """
    Predit l'evolution future du score via LSTM.
    sequence : liste de dicts {week, score, time_spent_min, interactions, ...}
               (au moins 3 semaines)
    weeks_ahead : nombre de semaines a predire
    Retourne : predicted_scores (liste), trend, confidence
    """
    load_lstm_model()
    lstm = _models["lstm"]["model"]
    if lstm is None:
        err_msg = _models["lstm"]["meta"].get("error", "Modele LSTM non disponible. Lancez train_models.py")
        return {"error": f"LSTM Error: {err_msg}"}

    if len(sequence) < 3:
        return {"error": "Au moins 3 semaines de donnees sont requises pour la prediction LSTM"}

    scaler = _models["lstm"]["scaler"]
    LSTM_FEATURES = ["engagement_score", "time_spent_min", "interactions",
                     "quiz_score", "submissions", "logins"]

    try:
        # Construire la sequence d'entree
        recent_seq = sequence[-8:]
        seq_data = []
        for point in recent_seq:
            row = [float(point.get(f) or 0) for f in LSTM_FEATURES]
            seq_data.append(row)

        X = np.array(seq_data, dtype=float)
        if scaler:
            X = scaler.transform(X)
        X = X.reshape(1, len(seq_data), len(LSTM_FEATURES))

        # Prediction iterative
        predicted_scores = []
        current_seq = X.copy()

        for step in range(weeks_ahead):
            pred = lstm.predict(current_seq, verbose=0)
            pred_score = float(np.clip(pred[0][0], 0, 100))
            if scaler:
                # Inverser la normalisation pour le score
                dummy = np.zeros((1, len(LSTM_FEATURES)))
                dummy[0, 0] = pred[0][0]
                pred_score = float(np.clip(scaler.inverse_transform(dummy)[0, 0], 0, 100))
            predicted_scores.append(round(pred_score, 1))

            # Faire avancer la fenetre
            new_point = current_seq[0, -1, :].copy()
            new_point[0] = pred[0][0]  # score predit
            current_seq = np.roll(current_seq, -1, axis=1)
            current_seq[0, -1, :] = new_point

        # Tendance lineaire sur la sequence historique
        historical_scores = [float(p.get("engagement_score") or 50) for p in sequence]
        if len(historical_scores) >= 2:
            x = np.arange(len(historical_scores))
            slope = np.polyfit(x, historical_scores, 1)[0]
            trend = "croissante" if slope > 1 else ("decroissante" if slope < -1 else "stable")
        else:
            trend = "stable"

        return {
            "predicted_scores": predicted_scores,
            "weeks_ahead":      weeks_ahead,
            "trend":            trend,
            "model":            "lstm",
            "historical_scores": historical_scores,
        }

    except Exception as e:
        logger.error("Erreur prediction LSTM : %s", e)
        return {"error": f"Erreur de prediction : {str(e)}"}


def predict_trend_linear(sequence: list, weeks_ahead: int = 3) -> dict:
    """
    Prediction de tendance par regression lineaire (axe 2, modele de reference).
    sequence : liste de dicts avec 'engagement_score'
    """
    if len(sequence) < 2:
        return {"error": "Au moins 2 points de donnees requis"}

    scores = [float(p.get("engagement_score") or 50) for p in sequence]
    weeks  = np.arange(len(scores))

    # Regression lineaire
    coeffs   = np.polyfit(weeks, scores, 1)
    slope    = float(coeffs[0])
    intercept= float(coeffs[1])

    # Predictions
    future_weeks = np.arange(len(scores), len(scores) + weeks_ahead)
    predicted    = [round(float(np.clip(slope * w + intercept, 0, 100)), 1)
                    for w in future_weeks]

    trend = "croissante" if slope > 1 else ("decroissante" if slope < -1 else "stable")

    return {
        "predicted_scores": predicted,
        "weeks_ahead":      weeks_ahead,
        "slope":            round(slope, 3),
        "trend":            trend,
        "model":            "linear_regression",
        "historical_scores": scores,
    }


# ── Metriques ─────────────────────────────────────────────────

def get_metrics() -> dict:
    """Retourne les metriques de comparaison des modeles (depuis models/metrics_comparison.json)."""
    if not _metrics_cache:
        load_detection_models()
    return _metrics_cache


def get_status() -> dict:
    """Retourne le statut complet du moteur ML."""
    ready = models_ready()
    return {
        "models_ready": ready,
        "detection_models": [k for k, v in ready.items() if v and k not in ["lstm", "iso"]],
        "temporal_models":  ["lstm"] if ready.get("lstm") else [],
        "anomaly_detector":  ready.get("iso", False),
        "features":          DETECTION_FEATURES,
        "metrics_available": bool(_metrics_cache),
    }
