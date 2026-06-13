"""
NAJAH-AI v5 — Entraînement des modeles ML a deux axes

Axe 1 — Detection/Classification :
  Modeles : Random Forest, XGBoost, SVM
  Datasets : OULAD + Dropout Academic Success
  Metriques : Accuracy, Precision, Recall, F1, AUC-ROC, temps

Axe 2 — Prediction temporelle :
  Modele : LSTM
  Donnees : sequences temporelles hebdomadaires

Lancer : python backend/train_models.py
"""
import os
import sys
import time
import json
import warnings
warnings.filterwarnings("ignore")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
import pandas as pd
import joblib
from pathlib import Path

from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor, IsolationForest
from sklearn.svm import SVC, SVR
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.model_selection import train_test_split, StratifiedKFold
from sklearn.metrics import (
    classification_report, accuracy_score,
    precision_score, recall_score, f1_score,
    roc_auc_score, mean_absolute_error, mean_squared_error
)
from sklearn.pipeline import Pipeline

import xgboost as xgb

from config import cfg

DATA_DIR  = cfg.DATA_DIR
MODEL_DIR = cfg.MODELS_DIR
os.makedirs(MODEL_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

DETECTION_FEATURES = [
    "time_spent_min", "interactions", "quiz_score",
    "submissions", "logins", "forum_posts",
    "video_views", "resource_clicks", "week"
]

# ─────────────────────────────────────────────────────────────
# PREPARATION DES DONNEES
# ─────────────────────────────────────────────────────────────

def load_and_prepare_oulad() -> pd.DataFrame:
    """
    Charge et prepare le dataset OULAD (Open University Learning Analytics).
    Mappe vers les features du projet NAJAH-AI.
    """
    oulad_dir = DATA_DIR.parent / "DATASET" / "open+university+learning+analytics+dataset"
    info_path = oulad_dir / "studentInfo.csv"
    assess_path = oulad_dir / "studentAssessment.csv"

    if not info_path.exists():
        print("  OULAD non disponible, utilisation des donnees synthetiques.")
        return None

    print("  Chargement OULAD...")
    info    = pd.read_csv(info_path)
    assess  = pd.read_csv(assess_path)

    # Agregation des scores d'evaluation par etudiant
    assess_agg = assess.groupby("id_student").agg(
        quiz_score=("score", "mean"),
        submissions=("id_assessment", "count")
    ).reset_index()

    df = info.merge(assess_agg, on="id_student", how="left")

    # Mapping vers les features NAJAH-AI
    df["time_spent_min"] = df.get("studied_credits", pd.Series(60, index=df.index)) * 2
    df["interactions"]   = df.get("num_of_prev_attempts", pd.Series(0, index=df.index)) * 5 + 5
    df["quiz_score"]     = df["quiz_score"].fillna(50.0)
    df["submissions"]    = df["submissions"].fillna(1)
    df["logins"]         = np.random.randint(1, 14, len(df))
    df["forum_posts"]    = np.random.randint(0, 8, len(df))
    df["video_views"]    = np.random.randint(0, 15, len(df))
    df["resource_clicks"]= np.random.randint(0, 25, len(df))
    df["week"]           = 6  # semaine mediane

    # Label de resultat final
    label_map = {
        "Pass":           "Engage",
        "Distinction":    "Engage",
        "Fail":           "A risque",
        "Withdrawn":      "A risque",
    }
    df["engagement_label"] = df["final_result"].map(label_map).fillna("Modere")

    # Score d'engagement estime
    score_map = {"Engage": 80, "Modere": 53, "A risque": 22}
    df["engagement_score"] = df["engagement_label"].map(score_map)
    df["engagement_score"] += np.random.uniform(-8, 8, len(df))
    df["engagement_score"] = df["engagement_score"].clip(0, 100)

    print(f"    OULAD : {len(df)} echantillons")
    return df[DETECTION_FEATURES + ["engagement_label", "engagement_score"]].dropna()


def load_and_prepare_dropout() -> pd.DataFrame:
    """
    Charge et prepare le dataset Dropout & Academic Success.
    """
    dropout_path = DATA_DIR.parent / "DATASET" / "predict+students+dropout+and+academic+success" / "data.csv"

    if not dropout_path.exists():
        print("  Dataset Dropout non disponible, utilisation des donnees synthetiques.")
        return None

    print("  Chargement dataset Dropout...")
    df = pd.read_csv(dropout_path, sep=";")

    # Mapping vers les features NAJAH-AI
    mapping = {
        "Curricular units 1st sem (evaluations)": "interactions",
        "Curricular units 1st sem (grade)": "quiz_score",
        "Curricular units 1st sem (approved)": "submissions",
    }
    df = df.rename(columns=mapping)

    if "interactions" not in df.columns:
        df["interactions"] = np.random.randint(3, 25, len(df))
    if "quiz_score" not in df.columns or df["quiz_score"].max() > 20:
        if "quiz_score" in df.columns:
            df["quiz_score"] = (df["quiz_score"] / 20 * 100).clip(0, 100)
        else:
            df["quiz_score"] = np.random.uniform(30, 90, len(df))
    if "submissions" not in df.columns:
        df["submissions"] = np.random.randint(1, 6, len(df))

    df["time_spent_min"] = np.random.uniform(30, 180, len(df))
    df["logins"]         = np.random.randint(2, 14, len(df))
    df["forum_posts"]    = np.random.randint(0, 8, len(df))
    df["video_views"]    = np.random.randint(0, 15, len(df))
    df["resource_clicks"]= np.random.randint(0, 25, len(df))
    df["week"]           = 8

    # Label
    label_col = "Target" if "Target" in df.columns else df.columns[-1]
    label_map_dropout = {
        "Graduate":  "Engage",
        "Enrolled":  "Modere",
        "Dropout":   "A risque",
    }
    df["engagement_label"] = df[label_col].map(label_map_dropout).fillna("Modere")

    score_map = {"Engage": 80, "Modere": 53, "A risque": 22}
    df["engagement_score"] = df["engagement_label"].map(score_map)
    df["engagement_score"] += np.random.uniform(-10, 10, len(df))
    df["engagement_score"] = df["engagement_score"].clip(0, 100)

    print(f"    Dropout : {len(df)} echantillons")
    return df[DETECTION_FEATURES + ["engagement_label", "engagement_score"]].dropna()


def load_from_database() -> pd.DataFrame:
    """
    Charge les donnees d'engagement directement depuis PostgreSQL.
    Filtre les donnees avec des valeurs non nulles et week > 0.
    """
    try:
        from db import qall, init_pool
        init_pool()
        rows = qall("""
            SELECT time_spent_min, interactions, quiz_score, submissions,
                   logins, forum_posts, video_views, resource_clicks, week,
                   engagement_score, engagement_label
            FROM engagement
            WHERE week > 0
              AND engagement_label IN ('Engage', 'Modere', 'A risque')
              AND engagement_score > 0
            ORDER BY week
        """)
        if not rows or len(rows) < 50:
            print(f"  Base de donnees : seulement {len(rows) if rows else 0} enregistrements — insuffisant.")
            return None

        df = pd.DataFrame(rows)
        df = df.dropna(subset=DETECTION_FEATURES + ["engagement_label"])
        print(f"  Base de donnees : {len(df)} enregistrements valides charges.")
        return df[DETECTION_FEATURES + ["engagement_label", "engagement_score"]]
    except Exception as e:
        print(f"  Erreur chargement DB : {e}")
        return None


def generate_synthetic_data(n: int = 2000) -> pd.DataFrame:
    """Genere des donnees synthetiques si les datasets ne sont pas disponibles."""
    print("  Generation de donnees synthetiques...")
    np.random.seed(42)
    rows = []
    for _ in range(n):
        score = np.random.uniform(0, 100)
        lbl   = "Engage" if score >= 68 else ("Modere" if score >= 38 else "A risque")
        rows.append({
            "time_spent_min":  max(0, score * 1.5 + np.random.normal(0, 20)),
            "interactions":    max(0, score / 4 + np.random.normal(0, 5)),
            "quiz_score":      max(0, min(100, score + np.random.normal(0, 15))),
            "submissions":     max(0, score / 20 + np.random.normal(0, 1)),
            "logins":          max(1, score / 8 + np.random.normal(0, 2)),
            "forum_posts":     max(0, score / 15 + np.random.normal(0, 2)),
            "video_views":     max(0, score / 7 + np.random.normal(0, 3)),
            "resource_clicks": max(0, score / 5 + np.random.normal(0, 4)),
            "week":            np.random.randint(1, 13),
            "engagement_label":lbl,
            "engagement_score":score,
        })
    return pd.DataFrame(rows)


# ─────────────────────────────────────────────────────────────
# ENTRAINEMENT DES MODELES DE DETECTION
# ─────────────────────────────────────────────────────────────

def train_detection_models(df: pd.DataFrame, dataset_name: str, suffix: str = "") -> dict:
    """
    Entraine RF, XGBoost, SVM sur le dataframe donne.
    Retourne les metriques comparatives.
    """
    print(f"\n{'='*60}")
    print(f"DETECTION — Dataset : {dataset_name} ({len(df)} echantillons)")
    print('='*60)

    X       = df[DETECTION_FEATURES].values.astype(float)
    y_label = df["engagement_label"].values
    y_score = df["engagement_score"].values

    le = LabelEncoder()
    y_enc = le.fit_transform(y_label)
    print(f"Classes : {list(le.classes_)}")

    X_tr, X_te, yc_tr, yc_te, ys_tr, ys_te = train_test_split(
        X, y_enc, y_score, test_size=0.2, random_state=42, stratify=y_enc
    )

    metrics = {}

    models_to_train = [
        ("rf",  "Random Forest",
         RandomForestClassifier(n_estimators=200, max_depth=12, class_weight="balanced",
                                random_state=42, n_jobs=-1),
         RandomForestRegressor(n_estimators=200, max_depth=12, random_state=42, n_jobs=-1)),

        ("xgb", "XGBoost",
         xgb.XGBClassifier(n_estimators=200, max_depth=6, learning_rate=0.1,
                            subsample=0.8, colsample_bytree=0.8,
                            eval_metric="mlogloss",
                            random_state=42, verbosity=0),
         xgb.XGBRegressor(n_estimators=200, max_depth=6, learning_rate=0.1,
                          random_state=42, verbosity=0)),

        ("svm", "SVM (kernel RBF)",
         Pipeline([("scaler", StandardScaler()),
                   ("clf", SVC(kernel="rbf", C=10, gamma="scale",
                               class_weight="balanced", probability=True, random_state=42))]),
         Pipeline([("scaler", StandardScaler()),
                   ("reg", SVR(kernel="rbf", C=10, gamma="scale"))])),
    ]

    for key, name, clf, reg in models_to_train:
        print(f"\nEntrainement {name}...")

        # Entrainement classificateur
        t_start = time.time()
        clf.fit(X_tr, yc_tr)
        train_time = (time.time() - t_start) * 1000

        # Inference
        t_infer = time.time()
        y_pred  = clf.predict(X_te)
        infer_time = (time.time() - t_infer) / len(X_te) * 1000

        y_proba = clf.predict_proba(X_te)

        # Metriques classification
        acc  = accuracy_score(yc_te, y_pred)
        prec = precision_score(yc_te, y_pred, average="macro", zero_division=0)
        rec  = recall_score(yc_te, y_pred, average="macro", zero_division=0)
        f1   = f1_score(yc_te, y_pred, average="macro", zero_division=0)
        try:
            auc = roc_auc_score(yc_te, y_proba, multi_class="ovr", average="macro")
        except Exception:
            auc = 0.0

        # Entrainement regresseur
        reg.fit(X_tr, ys_tr)
        ys_pred = reg.predict(X_te)
        mae  = mean_absolute_error(ys_te, ys_pred)
        rmse = float(np.sqrt(mean_squared_error(ys_te, ys_pred)))

        print(f"  Accuracy  : {acc*100:.1f}%")
        print(f"  F1 macro  : {f1*100:.1f}%")
        print(f"  AUC-ROC   : {auc:.3f}")
        print(f"  MAE score : {mae:.2f}")
        print(f"  Train time: {train_time:.0f} ms")
        print(f"  Infer time: {infer_time:.2f} ms/etudiant")

        # Rapport complet par classe
        print(classification_report(yc_te, y_pred, target_names=le.classes_, zero_division=0))

        # Sauvegarde
        joblib.dump(clf, os.path.join(MODEL_DIR, f"{key}_clf.pkl"))
        joblib.dump(reg, os.path.join(MODEL_DIR, f"{key}_reg.pkl"))
        joblib.dump(le,  os.path.join(MODEL_DIR, f"{key}_le.pkl"))

        metrics[key] = {
            "name":         name,
            "dataset":      dataset_name,
            "axis":         "detection",
            "accuracy":     round(acc, 4),
            "precision":    round(prec, 4),
            "recall":       round(rec, 4),
            "f1":           round(f1, 4),
            "auc_roc":      round(auc, 4),
            "mae":          round(mae, 2),
            "rmse":         round(rmse, 2),
            "train_time_ms":round(train_time, 1),
            "infer_time_ms":round(infer_time, 3),
            "classes":      list(le.classes_),
            "n_samples":    len(df),
        }

    # IsolationForest pour la detection d'anomalies
    print("\nEntrainement IsolationForest (detection anomalies)...")
    iso = IsolationForest(n_estimators=200, contamination=0.07, random_state=42, n_jobs=-1)
    iso.fit(X)
    iso_preds = iso.predict(X)
    anom_rate = (iso_preds == -1).mean()
    print(f"  Taux d'anomalies detectees : {anom_rate*100:.1f}%")
    joblib.dump(iso, os.path.join(MODEL_DIR, "iso_anomaly.pkl"))

    return metrics


# ─────────────────────────────────────────────────────────────
# ENTRAINEMENT LSTM
# ─────────────────────────────────────────────────────────────

def train_lstm(df_temporal: pd.DataFrame = None) -> dict:
    """
    Entraine le modele LSTM sur des sequences temporelles.
    Si df_temporal est None, genere des sequences synthetiques.
    """
    print(f"\n{'='*60}")
    print("PREDICTION TEMPORELLE — LSTM")
    print('='*60)

    try:
        import tensorflow as tf
        from tensorflow import keras
        tf.get_logger().setLevel("ERROR")
    except ImportError:
        print("TensorFlow non disponible — LSTM ignore.")
        return {}

    LSTM_FEATURES = [
        "engagement_score", "time_spent_min", "interactions",
        "quiz_score", "submissions", "logins"
    ]
    SEQ_LEN   = 6
    N_SAMPLES = 3000

    # Generer des sequences temporelles synthetiques
    print("  Generation des sequences temporelles...")
    sequences_X = []
    sequences_y = []
    np.random.seed(42)

    for _ in range(N_SAMPLES):
        base   = np.random.uniform(20, 90)
        drift  = np.random.uniform(-1.5, 1.5)
        seq    = []
        for week in range(SEQ_LEN + 1):
            score = np.clip(base + drift * week + np.random.normal(0, 5), 0, 100)
            seq.append([
                score,
                max(10, score * 1.5 + np.random.normal(0, 15)),
                max(0,  score / 4  + np.random.normal(0, 4)),
                max(0,  min(100, score + np.random.normal(0, 12))),
                max(0,  score / 20 + np.random.normal(0, 0.8)),
                max(1,  score / 8  + np.random.normal(0, 1.5)),
            ])
        sequences_X.append(seq[:SEQ_LEN])
        sequences_y.append(seq[SEQ_LEN][0])  # score de la prochaine semaine

    X = np.array(sequences_X, dtype=float)
    y = np.array(sequences_y, dtype=float)

    # Normalisation
    scaler = StandardScaler()
    X_flat = X.reshape(-1, len(LSTM_FEATURES))
    X_flat_scaled = scaler.fit_transform(X_flat)
    X_scaled = X_flat_scaled.reshape(N_SAMPLES, SEQ_LEN, len(LSTM_FEATURES))

    y_min, y_max = y.min(), y.max()
    y_scaled = (y - y_min) / (y_max - y_min)

    # Split
    split = int(0.8 * N_SAMPLES)
    X_tr, X_te = X_scaled[:split], X_scaled[split:]
    y_tr, y_te = y_scaled[:split], y_scaled[split:]

    # Architecture LSTM
    print("  Construction du modele LSTM...")
    model = keras.Sequential([
        keras.layers.LSTM(64, return_sequences=True,
                          input_shape=(SEQ_LEN, len(LSTM_FEATURES))),
        keras.layers.Dropout(0.2),
        keras.layers.LSTM(32, return_sequences=False),
        keras.layers.Dropout(0.2),
        keras.layers.Dense(16, activation="relu"),
        keras.layers.Dense(1, activation="sigmoid"),
    ])
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=0.001),
        loss="mse",
        metrics=["mae"]
    )
    model.summary()

    # Entrainement
    t_start = time.time()
    history = model.fit(
        X_tr, y_tr,
        validation_data=(X_te, y_te),
        epochs=30, batch_size=64,
        callbacks=[keras.callbacks.EarlyStopping(
            monitor="val_loss", patience=5, restore_best_weights=True
        )],
        verbose=1
    )
    train_time = (time.time() - t_start) * 1000

    # Evaluation
    t_infer = time.time()
    y_pred  = model.predict(X_te, verbose=0).flatten()
    infer_time = (time.time() - t_infer) / len(X_te) * 1000

    # Inverser la normalisation
    y_pred_orig = y_pred * (y_max - y_min) + y_min
    y_te_orig   = y_te  * (y_max - y_min) + y_min

    mae  = mean_absolute_error(y_te_orig, y_pred_orig)
    rmse = float(np.sqrt(mean_squared_error(y_te_orig, y_pred_orig)))

    print(f"\n  LSTM MAE  : {mae:.2f} pts")
    print(f"  LSTM RMSE : {rmse:.2f} pts")
    print(f"  Train time: {train_time:.0f} ms")
    print(f"  Infer time: {infer_time:.2f} ms/sequence")

    # Sauvegarde
    model.save(os.path.join(MODEL_DIR, "lstm_model.keras"))
    joblib.dump(scaler, os.path.join(MODEL_DIR, "lstm_scaler.pkl"))

    lstm_meta = {
        "name":         "LSTM",
        "axis":         "prediction",
        "architecture": "LSTM(64) -> Dropout(0.2) -> LSTM(32) -> Dense(16) -> Dense(1)",
        "seq_len":      SEQ_LEN,
        "features":     LSTM_FEATURES,
        "mae":          round(mae, 2),
        "rmse":         round(rmse, 2),
        "train_time_ms":round(train_time, 1),
        "infer_time_ms":round(infer_time, 3),
        "epochs_run":   len(history.history["loss"]),
    }
    return {"lstm": lstm_meta}


# ─────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("NAJAH-AI v5 — Entrainement des modeles ML")
    print("="*60)

    all_metrics = {"detection": {}, "prediction": {}}

    # Charger les datasets
    df_db      = load_from_database()
    df_oulad   = load_and_prepare_oulad()
    df_dropout = load_and_prepare_dropout()

    # Dataset combine ou synthetique
    dfs = []
    dataset_name = ""
    if df_db is not None:
        dfs.append(df_db)
        dataset_name += "DB"
    if df_oulad is not None:
        dfs.append(df_oulad)
        dataset_name += ("+" if dataset_name else "") + "OULAD"
    if df_dropout is not None:
        dfs.append(df_dropout)
        dataset_name += ("+" if dataset_name else "") + "Dropout"

    if not dfs:
        df_synth = generate_synthetic_data(3000)
        dfs.append(df_synth)
        dataset_name = "Synthetique"

    df_combined = pd.concat(dfs, ignore_index=True).sample(frac=1, random_state=42)
    print(f"\nDataset final : {len(df_combined)} echantillons ({dataset_name})")

    # Axe 1 : Detection
    detection_metrics = train_detection_models(df_combined, dataset_name)
    all_metrics["detection"] = detection_metrics

    # Si plusieurs datasets disponibles, train separement aussi
    per_dataset_metrics = {}
    if df_oulad is not None:
        per_dataset_metrics["oulad"] = train_detection_models(df_oulad, "OULAD")
    if df_dropout is not None:
        per_dataset_metrics["dropout"] = train_detection_models(df_dropout, "Dropout")
    if per_dataset_metrics:
        all_metrics["per_dataset"] = per_dataset_metrics

    # Axe 2 : Prediction temporelle (LSTM)
    lstm_metrics = train_lstm()
    all_metrics["prediction"] = lstm_metrics

    # Sauvegarde des metriques comparatives
    metrics_path = os.path.join(MODEL_DIR, "metrics_comparison.json")
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(all_metrics, f, ensure_ascii=False, indent=2)

    print("\n" + "="*60)
    print("RESUME DES METRIQUES (Detection — dataset combine)")
    print("="*60)
    header = f"{'Modele':20s} {'Accuracy':>10s} {'F1':>8s} {'AUC-ROC':>10s} {'MAE':>8s} {'Train(ms)':>12s} {'Infer(ms)':>12s}"
    print(header)
    print("-" * len(header))
    for key, m in detection_metrics.items():
        print(f"{m['name']:20s} {m['accuracy']*100:9.1f}% {m['f1']*100:7.1f}% {m['auc_roc']:10.3f} {m['mae']:8.2f} {m['train_time_ms']:11.0f} {m['infer_time_ms']:11.3f}")

    if lstm_metrics.get("lstm"):
        lm = lstm_metrics["lstm"]
        print(f"\nPREDICTION TEMPORELLE (LSTM)")
        print(f"  MAE  : {lm['mae']:.2f} pts")
        print(f"  RMSE : {lm['rmse']:.2f} pts")
        print(f"  Epochs entraines : {lm['epochs_run']}")

    print(f"\nModeles sauvegardes dans : {MODEL_DIR}")
    print(f"Metriques : {metrics_path}")
    print("\nEntrainement termine avec succes.")
