import React, { useState } from "react";
import "./f05.css";

const API = "http://localhost:5000/api/features/05";

const MetricCard = ({ label, value, tone = "normal" }) => (
  <div className={`f05-metric-card f05-metric-${tone}`}>
    <span className="f05-metric-label">{label}</span>
    <span className="f05-metric-value">{value}</span>
  </div>
);

const ScatterPlot = ({ points }) => {
  if (!points || !points.length) return null;

  const xValues = points.map((p) => p.x);
  const yValues = points.map((p) => p.y);
  const xMin = Math.min(...xValues);
  const xMax = Math.max(...xValues);
  const yMin = Math.min(...yValues);
  const yMax = Math.max(...yValues);
  const width = 740;
  const height = 320;
  const padding = 40;
  const safeRange = (max, min) => (max === min ? 1 : max - min);

  const mapX = (value) =>
    padding + ((value - xMin) / safeRange(xMax, xMin)) * (width - padding * 2);
  const mapY = (value) =>
    height - padding - ((value - yMin) / safeRange(yMax, yMin)) * (height - padding * 2);

  return (
    <div className="f05-chart-card">
      <div className="f05-chart-title">Earnings vs Hours Scatter Plot</div>
      <svg className="f05-scatter-svg" viewBox={`0 0 ${width} ${height}`}>
        <rect x="0" y="0" width={width} height={height} rx="24" fill="#0b1220" />
        <g opacity="0.25">
          <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="#718096" />
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#718096" />
          <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="#718096" />
          <line x1={width - padding} y1={padding} x2={width - padding} y2={height - padding} stroke="#718096" />
        </g>
        {points.map((point, index) => (
          <circle
            key={`${point.worker_id}-${index}`}
            cx={mapX(point.x)}
            cy={mapY(point.y)}
            r={point.anomaly ? 6 : 4}
            fill={point.anomaly ? "#f97316" : "#34d399"}
            stroke="#0f172a"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div className="f05-chart-legend">
        <span className="f05-legend-dot f05-legend-normal"></span> Normal
        <span className="f05-legend-dot f05-legend-alert"></span> Anomaly
      </div>
    </div>
  );
};

const BoxPlot = ({ label, values }) => {
  if (!values || values.length !== 5) return null;
  const [min, q1, median, q3, max] = values;
  const width = 580;
  const padding = 36;
  const range = max === min ? 1 : max - min;
  const scale = (value) => padding + ((value - min) / range) * (width - padding * 2);

  return (
    <div className="f05-boxplot-card">
      <div className="f05-chart-title">{label} Box Plot</div>
      <svg viewBox={`0 0 ${width} 100`} className="f05-boxplot-svg">
        <line
          x1={scale(min)}
          y1="52"
          x2={scale(max)}
          y2="52"
          stroke="#94a3b8"
          strokeWidth="2"
        />
        <rect
          x={scale(q1)}
          y="34"
          width={Math.max(1, scale(q3) - scale(q1))}
          height="36"
          fill="rgba(56, 189, 248, 0.25)"
          stroke="#38bdf8"
          strokeWidth="2"
          rx="10"
        />
        <line x1={scale(median)} y1="34" x2={scale(median)} y2="70" stroke="#0ea5e9" strokeWidth="3" />
        <circle cx={scale(min)} cy="52" r="5" fill="#f8fafc" />
        <circle cx={scale(max)} cy="52" r="5" fill="#f8fafc" />
      </svg>
      <div className="f05-boxplot-values">
        <span>Min: {min}</span>
        <span>Q1: {q1}</span>
        <span>Median: {median}</span>
        <span>Q3: {q3}</span>
        <span>Max: {max}</span>
      </div>
    </div>
  );
};

const Table = ({ columns, rows }) => (
  <div className="f05-table-wrapper">
    <table className="f05-table">
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col}>{col}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {columns.map((col) => (
              <td key={`${index}-${col}`}>{row[col] ?? "—"}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

function Feature05() {
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState(null);

  const executeAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error(`Server returned status: ${res.status}`);
      const data = await res.json();
      setPayload(data);
    } catch (err) {
      setError(err.message);
      setPayload(null);
    } finally {
      setLoading(false);
    }
  };

  const summary = payload?.summary || {};
  const chartData = payload?.chart_data || {};
  const standardizedSample = payload?.standardized_sample || [];
  const outliers = payload?.outliers || [];
  const insights = payload?.insights || [];

  return (
    <div className="f05-layout">
      <div className="f05-glow f05-glow-left"></div>
      <div className="f05-glow f05-glow-right"></div>

      <div className="f05-content-wrapper">
        <header className="f05-hero">
          <div className="f05-tag">Module 05 // Standardization & Outliers</div>
          <h1 className="f05-heading">Standardization & Outlier <span className="f05-highlight">Engine</span></h1>
          <p className="f05-description">
            Normalize the dataset, detect anomalies using Z-score and IQR, and expose suspicious worker entries with combined reasoning.
          </p>

          <button
            className={`f05-action-btn ${loading ? "loading" : ""}`}
            onClick={executeAnalysis}
            disabled={loading}
          >
            {loading ? (
              <><span className="f05-spinner"></span> Running Standardization...</>
            ) : (
              <><span className="f05-btn-icon">⚙️</span> Analyze Dataset</>
            )}
          </button>
        </header>

        {error && (
          <div className="f05-error-banner">
            <span className="error-icon">⚠️</span> {error}
          </div>
        )}

        {payload && (
          <div className="f05-results">
            <div className="f05-summary-grid">
              <MetricCard label="Rows Processed" value={summary.total_rows ?? 0} />
              <MetricCard label="Outliers Detected" value={summary.outliers_detected ?? 0} tone="alert" />
              <MetricCard label="Earnings IQR" value={summary.earnings_iqr ?? 0} />
              <MetricCard label="Hours IQR" value={summary.hours_iqr ?? 0} />
            </div>

            <section className="f05-section">
              <h2 className="f05-section-title">Visual Analysis</h2>
              <div className="f05-charts-grid">
                <ScatterPlot points={chartData.scatter || []} />
                <div className="f05-boxplot-stack">
                  <BoxPlot label="Earnings" values={chartData.box?.earnings || []} />
                  <BoxPlot label="Hours" values={chartData.box?.hours || []} />
                </div>
              </div>
            </section>

            <section className="f05-section">
              <h2 className="f05-section-title">Standardized Sample</h2>
              <Table
                columns={[
                  "worker_id",
                  "earnings",
                  "earnings_z",
                  "hours",
                  "hours_z",
                  "jobs",
                  "jobs_z",
                  "rating",
                  "rating_z",
                ]}
                rows={standardizedSample}
              />
            </section>

            <section className="f05-section">
              <div className="f05-section-header">
                <h2 className="f05-section-title">Anomaly Table</h2>
                <span className="f05-section-note">Showing top {Math.min(outliers.length, 10)} anomalies</span>
              </div>
              <Table
                columns={["worker_id", "platform", "location", "earnings", "hours", "jobs", "rating", "reasons"]}
                rows={outliers.slice(0, 10).map((row) => ({ ...row, reasons: row.reasons.join(", ") }))}
              />
            </section>

            <section className="f05-section f05-insights-section">
              <h2 className="f05-section-title">Combined Insights</h2>
              <ul className="f05-insights-list">
                {insights.map((insight, index) => (
                  <li key={index}>{insight}</li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

export default Feature05;