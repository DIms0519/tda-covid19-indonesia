# -*- coding: utf-8 -*-
"""
Full-Stack Flask Monitoring Server — TDA COVID-19 Indonesia (Ward)
Jalankan server:
    python app.py
Buka di browser:
    http://127.0.0.1:5000
"""

import csv
import gzip
import io
import json
import os
import tempfile
from threading import Lock
from urllib.parse import unquote
from flask import Flask, jsonify, render_template, request, send_file

try:
    import pandas as pd
    from tda_engine import CovidTDAEngine, POPULATION_FILE, SCENARIOS
    HAS_FULL_ENGINE = True
except ImportError:
    pd = None
    CovidTDAEngine = None
    POPULATION_FILE = "Data_Penduduk_34_Provinsi_2020-2023_Normalisasi_Epidemi.xlsx"
    SCENARIOS = {("norm", 7): 3, ("norm", 15): 4}
    HAS_FULL_ENGINE = False

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_EXCEL = os.path.abspath(os.path.join(BASE_DIR, "..", "data_covid_provinsi.xlsx"))
CACHE_DIR = os.path.join(BASE_DIR, "data", "colab_cache")
BUNDLE_PATH = os.path.join(BASE_DIR, "data", "vercel_bundle.json.gz")
POP_PATH = os.path.join(os.path.dirname(BASE_DIR), POPULATION_FILE)
UPLOAD_DIR = os.path.join(BASE_DIR, "data", "uploads")

app = Flask(__name__, template_folder="templates", static_folder="static")
app.config["TEMPLATES_AUTO_RELOAD"] = True
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0


@app.after_request
def add_no_cache_headers(response):
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response


class BundleEngine:
    """Lightweight read-only engine backed by precomputed vercel_bundle.json."""

    def __init__(self, bundle_path):
        if bundle_path.endswith(".gz"):
            with gzip.open(bundle_path, "rt", encoding="utf8") as file:
                self.bundle = json.load(file)
        else:
            with open(bundle_path, encoding="utf8") as file:
                self.bundle = json.load(file)
        self.population_source = "Populasi_Wide"
        self.prov_cols = list(self.bundle["timeseries"].keys())
        self.dates_raw = []

    def result(self, mode, window, target_k=None):
        key = f"{mode}-{window}"
        if key not in self.bundle["scenarios"]:
            raise ValueError("Skenario tidak tersedia pada bundle serverless.")
        return self.bundle["scenarios"][key]

    def get_province_timeseries(self, prov_name, mode="norm"):
        return self.bundle["timeseries"][prov_name]


upload_lock = Lock()
uploaded_path = os.path.join(UPLOAD_DIR, "uploaded_covid_data.xlsx")
case_path = next((path for path in (uploaded_path, DEFAULT_EXCEL, POP_PATH) if os.path.isfile(path)), DEFAULT_EXCEL)
if HAS_FULL_ENGINE and os.path.isfile(case_path):
    engine = CovidTDAEngine(case_path, POP_PATH, CACHE_DIR)
else:
    engine = BundleEngine(BUNDLE_PATH)


def scenario(current):
    mode = request.args.get("mode", "norm")
    window = int(request.args.get("window", 15))
    k = int(request.args["k"]) if "k" in request.args else None
    if request.args.get("criterion", "1/e") != "1/e":
        raise ValueError("Pipeline Colab memakai ambang 1/e.")
    return current.result(mode, window, k)


@app.errorhandler(ValueError)
def invalid_data(exc):
    return jsonify(status="error", message=str(exc)), 400


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/evaluation", methods=["GET"])
def api_evaluation():
    current = engine
    if isinstance(current, BundleEngine):
        return jsonify(current.bundle["evaluation"])
    selected_k = {str(window): SCENARIOS["norm", window] for window in (7, 15)}
    if current.population_source != "Populasi_Wide":
        with open(os.path.join(BASE_DIR, "data", "colab_normalization_evaluation.json"), encoding="utf8") as file:
            reference = json.load(file)
        return jsonify(status="ok", source="colab", selected_k=selected_k, **reference)
    results = {window: current.result("norm", window) for window in (7, 15)}
    by_k = {window: {row["k"]: row for row in result["k_evaluation"]}
            for window, result in results.items()}
    rows = [{"k": k, **{f"ma{window}_{metric}": by_k[window][k][metric]
                        for window in (7, 15) for metric in ("silhouette", "dbi")}}
            for k in by_k[7]]
    return jsonify(status="ok", source="dataset", selected_k=selected_k, rows=rows)


@app.route("/api/dashboard", methods=["GET"])
def api_dashboard():
    data = scenario(engine)
    # Return lightweight overview + province list (province_details fetched on-demand or included)
    return jsonify({
        "status": "ok",
        "meta": data["meta"],
        "k_evaluation": data["k_evaluation"],
        "clusters": data["clusters"],
        "dates_compact": data["dates_compact"],
        "cluster_trajectories": data["cluster_trajectories"],
        "provinces": data["provinces"],
    })


@app.route("/api/province", methods=["GET"])
@app.route("/api/province/<path:prov_name>", methods=["GET"])
def api_province_detail(prov_name=None):
    prov_name = prov_name or request.args.get("name", "")
    current = engine
    # Vercel rewrites can leave percent-encoded spaces in Flask's path value.
    if prov_name not in current.prov_cols:
        prov_name = unquote(prov_name)
    if prov_name not in current.prov_cols:
        return jsonify(status="error", message="Provinsi tidak ditemukan."), 404
    data = scenario(current)
    ts = current.get_province_timeseries(prov_name, data["meta"]["mode"])
    tda_det = data["province_details"][prov_name]
    prov_summary = next(p for p in data["provinces"] if p["province"] == prov_name)

    return jsonify({
        "status": "ok",
        "summary": prov_summary, "mode": data["meta"]["mode"], "window": data["meta"]["window"],
        "timeseries": ts,
        "tda": tda_det,
    })


@app.route("/api/upload", methods=["POST"])
def api_upload_excel():
    if not HAS_FULL_ENGINE:
        return jsonify(status="error", message="Upload ulang Excel hanya tersedia pada server lokal."), 400
    if "file" not in request.files:
        return jsonify({"status": "error", "message": "Tidak ada file yang diunggah."}), 400
    f = request.files["file"]
    if not f.filename:
        return jsonify({"status": "error", "message": "Nama file kosong."}), 400

    global engine
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    with upload_lock, tempfile.TemporaryDirectory(dir=UPLOAD_DIR) as folder:
        path = os.path.join(folder, "cases.xlsx")
        f.save(path)
        try:
            candidate = CovidTDAEngine(path, POP_PATH, CACHE_DIR)
            for window in (7, 15):
                candidate.result("norm", window)
        except Exception as exc:
            return jsonify(status="error", message=f"Dataset gagal diproses. {exc}"), 400
        os.replace(path, uploaded_path)
        engine = candidate
    return jsonify(status="ok", message="Dataset dan hasil Ward berhasil diperbarui.",
                   provinces_count=len(candidate.prov_cols), days_count=len(candidate.dates_raw))


@app.route("/api/export/csv", methods=["GET"])
def api_export_csv():
    data = scenario(engine)
    window, k, mode = (data["meta"][key] for key in ("window", "k", "mode"))
    rename = {"h0_max_death": "Epsilon_conn", "h1_max_1": "L1", "h1_max_2": "L2", "h1_total": "TP1"}
    rows = data["provinces"]
    headers = [rename.get(col, col) for col in rows[0].keys()] if rows else []
    buf = io.StringIO()
    writer = csv.writer(buf)
    if headers:
        writer.writerow(headers)
        for row in rows:
            writer.writerow(row.values())
    mem = io.BytesIO(buf.getvalue().encode("utf-8-sig"))
    mem.seek(0)
    return send_file(
        mem,
        mimetype="text/csv",
        as_attachment=True,
        download_name=f"Hasil_TDA_Ward_{mode}_K{k}_MA{window}_Indonesia.csv",
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    host = os.environ.get("HOST", "0.0.0.0")
    print(f"Server TDA COVID-19 Indonesia aktif di http://127.0.0.1:{port} (LAN host={host})")
    app.run(host=host, port=port, debug=False)
