import csv
import json
import os
import statistics

# ─── Helpers ───────────────────────────────────────────────────────────────────

def parse_numeric(value, field_name):
    if value is None:
        return None
    raw = str(value).strip()
    if not raw or raw.lower() in {"nan", "??", "none"}:
        return None

    if field_name == "hours_worked":
        mapping = {"ten": 10, "eight": 8, "zero": 0}
        if raw.lower() in mapping:
            return float(mapping[raw.lower()])

    try:
        return float(raw)
    except ValueError:
        return None


def quartile(sorted_values, q):
    if not sorted_values:
        return 0
    position = q * (len(sorted_values) - 1)
    lower = int(position)
    upper = min(lower + 1, len(sorted_values) - 1)
    fraction = position - lower
    return sorted_values[lower] + (sorted_values[upper] - sorted_values[lower]) * fraction


def safe_stats(values):
    values = sorted(values)
    if not values:
        return {"mean": 0, "median": 0, "std": 0, "min": 0, "max": 0, "q1": 0, "q3": 0, "iqr": 0}

    mean_value = round(sum(values) / len(values), 2)
    median_value = round(statistics.median(values), 2)
    std_value = round(statistics.pstdev(values), 2) if len(values) > 1 else 0
    q1 = round(quartile(values, 0.25), 2)
    q3 = round(quartile(values, 0.75), 2)
    iqr_value = round(q3 - q1, 2)

    return {
        "mean": mean_value,
        "median": median_value,
        "std": std_value,
        "min": round(values[0], 2),
        "max": round(values[-1], 2),
        "q1": q1,
        "q3": q3,
        "iqr": iqr_value,
    }


# ─── Data Loading ──────────────────────────────────────────────────────────────

def load_and_clean_data():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    raw_path = os.path.join(script_dir, "..", "..", "data", "raw", "gig_dirty_data.csv")
    cleaned = []

    with open(raw_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            earnings = parse_numeric(row.get("earnings_per_day", ""), "earnings")
            hours = parse_numeric(row.get("hours_worked", ""), "hours_worked")
            jobs = parse_numeric(row.get("jobs_completed", ""), "jobs")
            rating = parse_numeric(row.get("rating", ""), "rating")

            if earnings is None or hours is None or jobs is None or rating is None:
                continue
            if earnings <= 0 or hours < 0 or jobs < 0 or rating < 1 or rating > 5:
                continue

            cleaned.append({
                "worker_id": row.get("worker_id", "").strip(),
                "platform": row.get("platform", "").strip(),
                "location": row.get("location", "").strip(),
                "date": row.get("date", "").strip(),
                "earnings": round(float(earnings), 2),
                "hours": round(float(hours), 2),
                "jobs": int(jobs),
                "rating": round(float(rating), 2),
            })

    return cleaned


def build_standardized_dataset(rows, stats):
    standardized = []
    for row in rows:
        item = row.copy()
        for field in ["earnings", "hours", "jobs", "rating"]:
            std = stats[field]["std"]
            z = 0 if std == 0 else (row[field] - stats[field]["mean"]) / std
            item[f"{field}_z"] = round(z, 2)
        standardized.append(item)
    return standardized


def detect_outliers(rows, stats):
    outliers = []
    ranges = {}

    for field in ["earnings", "hours", "jobs", "rating"]:
        low = stats[field]["q1"] - 1.5 * stats[field]["iqr"]
        high = stats[field]["q3"] + 1.5 * stats[field]["iqr"]
        ranges[field] = (low, high)

    for row in rows:
        reasons = []
        for field in ["earnings", "hours", "jobs", "rating"]:
            z = row[f"{field}_z"]
            if abs(z) >= 2.5:
                reasons.append(f"zscore_{field}")
            low, high = ranges[field]
            if row[field] < low or row[field] > high:
                reasons.append(f"iqr_{field}")

        if reasons:
            outliers.append({
                "worker_id": row["worker_id"],
                "platform": row["platform"],
                "location": row["location"],
                "earnings": row["earnings"],
                "hours": row["hours"],
                "jobs": row["jobs"],
                "rating": row["rating"],
                "reasons": sorted(set(reasons)),
            })

    return outliers


def save_standardized_csv(rows):
    script_dir = os.path.dirname(os.path.abspath(__file__))
    out_path = os.path.join(script_dir, "..", "outputs", "standardized_dataset.csv")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    fieldnames = [
        "worker_id",
        "platform",
        "location",
        "date",
        "earnings",
        "earnings_z",
        "hours",
        "hours_z",
        "jobs",
        "jobs_z",
        "rating",
        "rating_z",
    ]

    with open(out_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            writer.writerow({
                "worker_id": row["worker_id"],
                "platform": row["platform"],
                "location": row["location"],
                "date": row["date"],
                "earnings": row["earnings"],
                "earnings_z": row["earnings_z"],
                "hours": row["hours"],
                "hours_z": row["hours_z"],
                "jobs": row["jobs"],
                "jobs_z": row["jobs_z"],
                "rating": row["rating"],
                "rating_z": row["rating_z"],
            })


# ─── Main ──────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    cleaned_rows = load_and_clean_data()
    numeric_stats = {
        field: safe_stats([row[field] for row in cleaned_rows])
        for field in ["earnings", "hours", "jobs", "rating"]
    }

    standardized_rows = build_standardized_dataset(cleaned_rows, numeric_stats)
    save_standardized_csv(standardized_rows)
    outliers = detect_outliers(standardized_rows, numeric_stats)

    scatter = [
        {
            "worker_id": row["worker_id"],
            "x": row["earnings"],
            "y": row["hours"],
            "anomaly": any(o["worker_id"] == row["worker_id"] for o in outliers),
        }
        for row in standardized_rows
    ]

    result = {
        "status": "success",
        "feature": "Standardization & Outlier Engine",
        "description": "Numeric standardization and anomaly detection using Z-score and IQR.",
        "summary": {
            "total_rows": len(standardized_rows),
            "outliers_detected": len(outliers),
            "earnings_iqr": numeric_stats["earnings"]["iqr"],
            "hours_iqr": numeric_stats["hours"]["iqr"],
            "jobs_iqr": numeric_stats["jobs"]["iqr"],
            "rating_iqr": numeric_stats["rating"]["iqr"],
        },
        "stats": numeric_stats,
        "standardized_sample": [
            {
                "worker_id": row["worker_id"],
                "earnings": row["earnings"],
                "earnings_z": row["earnings_z"],
                "hours": row["hours"],
                "hours_z": row["hours_z"],
                "jobs": row["jobs"],
                "jobs_z": row["jobs_z"],
                "rating": row["rating"],
                "rating_z": row["rating_z"],
            }
            for row in standardized_rows[:8]
        ],
        "outliers": outliers,
        "chart_data": {
            "scatter": scatter,
            "box": {
                "earnings": [
                    numeric_stats["earnings"]["min"],
                    numeric_stats["earnings"]["q1"],
                    numeric_stats["earnings"]["median"],
                    numeric_stats["earnings"]["q3"],
                    numeric_stats["earnings"]["max"],
                ],
                "hours": [
                    numeric_stats["hours"]["min"],
                    numeric_stats["hours"]["q1"],
                    numeric_stats["hours"]["median"],
                    numeric_stats["hours"]["q3"],
                    numeric_stats["hours"]["max"],
                ],
            },
        },
        "insights": [
            "Dataset normalized using z-score across earnings, hours, jobs, and rating.",
            f"Detected {len(outliers)} anomalous records using combined Z-score and IQR logic.",
            "Outliers are highlighted where values fall far outside the dataset distribution.",
        ],
    }

    print(json.dumps(result, indent=2))