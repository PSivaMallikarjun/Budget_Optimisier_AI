import { useState } from "react";

const money = (n) => (n == null ? "–" : Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 }));

const SAMPLE = [
  { name: "Payments API", history: "300, 320, 345, 360, 390, 410, 430, 455, 470, 500, 520, 545", priority: 1 },
  { name: "Customer portal", history: "180, 185, 190, 200, 205, 210, 220, 225, 230, 240, 245, 250", priority: 2 },
  { name: "Reporting batch", history: "90, 95, 92, 100, 98, 105, 110, 108, 115, 118, 120, 125", priority: 4 },
];

export default function App() {
  const [rows, setRows] = useState(SAMPLE);
  const [budget, setBudget] = useState(60000);
  const [headroom, setHeadroom] = useState(20);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (i, key, value) => setRows(rows.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const body = {
        budget: Number(budget),
        headroom: Number(headroom) / 100,
        services: rows.map((r) => ({
          name: r.name,
          priority: Number(r.priority),
          history: r.history.split(",").map((x) => Number(x.trim())).filter((x) => !Number.isNaN(x)),
        })),
      };
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).detail || `Request failed (${res.status})`);
      setResult(await res.json());
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app">
      <header>
        <h1>Budget Optimiser AI</h1>
        <p>Forecasts service demand, sizes hardware, and checks it against your budget. Every change needs your approval.</p>
      </header>

      <section className="card">
        <h2>Services</h2>
        <p className="hint">History is monthly peak demand, oldest first, comma-separated.</p>
        {rows.map((r, i) => (
          <div key={i} className="svc">
            <input value={r.name} onChange={(e) => update(i, "name", e.target.value)} placeholder="Service name" />
            <input value={r.history} onChange={(e) => update(i, "history", e.target.value)} placeholder="300, 320, 345…" />
            <select value={r.priority} onChange={(e) => update(i, "priority", e.target.value)}>
              {[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>Priority {p}</option>)}
            </select>
            <button className="ghost" onClick={() => setRows(rows.filter((_, idx) => idx !== i))}>Remove</button>
          </div>
        ))}
        <button className="ghost" onClick={() => setRows([...rows, { name: "", history: "", priority: 3 }])}>+ Add service</button>
      </section>

      <section className="card row">
        <label>Three-year budget
          <input type="number" value={budget} onChange={(e) => setBudget(e.target.value)} />
        </label>
        <label>Safety headroom (%)
          <input type="number" value={headroom} onChange={(e) => setHeadroom(e.target.value)} />
        </label>
        <button className="primary" onClick={run} disabled={busy}>{busy ? "Planning…" : "Create plan"}</button>
      </section>

      {error && <div className="error">{error}</div>}

      {result && (
        <>
          <section className="card">
            <div className="kpis">
              <div><span>Three-year cost</span><b>{money(result.total_three_year_cost)}</b></div>
              <div><span>Budget</span><b>{money(result.budget)}</b></div>
              <div className={result.fits_budget ? "ok" : "bad"}>
                <span>Status</span><b>{result.fits_budget ? "Fits budget" : "Over budget"}</b>
              </div>
            </div>
          </section>

          <section className="card">
            <h2>Hardware per service</h2>
            <table>
              <thead><tr><th>Service</th><th>Priority</th><th>Peak demand</th><th>Hardware</th><th>Units</th><th>3-year cost</th></tr></thead>
              <tbody>
                {result.lines.map((l) => (
                  <tr key={l.service}>
                    <td>{l.service}</td><td>{l.priority}</td><td>{l.peak_demand}</td>
                    <td>{l.sku}</td><td>{l.units}</td><td>{money(l.three_year_cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="card">
            <h2>Agent recommendations</h2>
            {result.recommendations.map((r, i) => (
              <div key={i} className="rec">
                <div className="rec-head">
                  <b>{r.action}</b>
                  {r.requires_approval && <span className="tag">Needs approval</span>}
                </div>
                <div className="hint">{r.service}: {r.why}</div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
