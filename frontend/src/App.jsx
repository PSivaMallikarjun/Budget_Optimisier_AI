import { useMemo, useState } from "react";
import Graph from "./Graph.jsx";
import { DEFAULT_GRAPH, buildPlanRequest, layoutGraph, money } from "./model.js";

const LAYERS = [
  { id: "context", label: "Context", hint: "The business view: which services matter, what depends on what, and the budget." },
  { id: "schematic", label: "Schematic", hint: "The technical view: each service and the hardware it would run on after a plan." },
  { id: "approval", label: "Approval", hint: "Every suggestion the agent makes. Nothing happens until someone approves it." },
];

const keyOf = (r) => r.action + "|" + r.service;

export default function App() {
  const [graph, setGraph] = useState(DEFAULT_GRAPH);
  const [layer, setLayer] = useState("context");
  const [selected, setSelected] = useState(null);
  const [plan, setPlan] = useState(null);
  const [approvals, setApprovals] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const laid = useMemo(() => layoutGraph(graph, layer, plan), [graph, layer, plan]);
  const node = graph.nodes.find((n) => n.id === selected);
  const pending = plan ? plan.recommendations.filter((r) => r.requires_approval && !approvals[keyOf(r)]).length : 0;

  const updateNode = (id, patch) =>
    setGraph((g) => ({ ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));

  const addNode = (type) => {
    const id = `${type}-${Date.now()}`;
    const base = type === "service"
      ? { id, type, label: "New service", priority: 3, history: "100, 110, 120, 130, 140, 150" }
      : { id, type, label: "New hardware option", capacity: 300, price: 4000, power_watts: 200 };
    setGraph((g) => ({ ...g, nodes: [...g.nodes, base] }));
    setSelected(id);
  };

  const removeNode = (id) => {
    setGraph((g) => ({
      ...g,
      nodes: g.nodes.filter((n) => n.id !== id),
      edges: g.edges.filter((e) => e.from !== id && e.to !== id),
    }));
    setSelected(null);
  };

  const toggleDep = (from, to) =>
    setGraph((g) => {
      const exists = g.edges.some((e) => e.from === from && e.to === to);
      return {
        ...g,
        edges: exists
          ? g.edges.filter((e) => !(e.from === from && e.to === to))
          : [...g.edges, { from, to }],
      };
    });

  const runPlan = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPlanRequest(graph)),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data.detail === "string" ? data.detail : "The plan could not be created. Check each box for missing or invalid values.");
      }
      setPlan(data);
      setApprovals({});
      setLayer("approval");
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const decide = (key, decision) => setApprovals((a) => ({ ...a, [key]: decision }));

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Budget Optimiser AI</h1>
          <p>Map your services, see what they need, and approve every change before it happens.</p>
        </div>
        <div className="actions">
          <button className="ghost" onClick={() => addNode("service")}>+ Service</button>
          <button className="ghost" onClick={() => addNode("hardware")}>+ Hardware</button>
          <button className="primary" onClick={runPlan} disabled={busy}>{busy ? "Planning…" : "Run plan"}</button>
        </div>
      </header>

      {error && <div className="error">{error}</div>}

      <nav className="layers">
        {LAYERS.map((l) => (
          <button key={l.id} className={layer === l.id ? "tab on" : "tab"} onClick={() => setLayer(l.id)}>
            {l.label}
            {l.id === "approval" && pending > 0 && <span className="badge">{pending}</span>}
          </button>
        ))}
      </nav>
      <p className="hint">{LAYERS.find((l) => l.id === layer).hint}</p>

      <div className="workspace">
        <section className="canvas card">
          {layer === "approval"
            ? <ApprovalPanel plan={plan} approvals={approvals} decide={decide} />
            : <Graph laid={laid} selected={selected} onSelect={setSelected} layer={layer} />}
        </section>
        <aside className="inspector card">
          <Inspector node={node} graph={graph} updateNode={updateNode} toggleDep={toggleDep} removeNode={removeNode} />
        </aside>
      </div>
    </div>
  );
}

function Inspector({ node, graph, updateNode, toggleDep, removeNode }) {
  if (!node) {
    return (
      <div className="empty">
        <h3>How to use this</h3>
        <p>1. Click any box to view or change it.</p>
        <p>2. Click <b>Run plan</b> to get hardware suggestions.</p>
        <p>3. Open the <b>Approval</b> tab. Nothing is bought until someone approves it.</p>
      </div>
    );
  }

  if (node.type === "service") {
    const others = graph.nodes.filter((n) => n.type === "service" && n.id !== node.id);
    const deps = graph.edges.filter((e) => e.from === node.id).map((e) => e.to);
    return (
      <div className="editor">
        <h3>Service</h3>
        <label>Name
          <input value={node.label} onChange={(e) => updateNode(node.id, { label: e.target.value })} />
        </label>
        <label>How important is it?
          <select value={node.priority} onChange={(e) => updateNode(node.id, { priority: Number(e.target.value) })}>
            <option value={1}>1 · Critical</option>
            <option value={2}>2 · High</option>
            <option value={3}>3 · Normal</option>
            <option value={4}>4 · Low</option>
            <option value={5}>5 · Can wait</option>
          </select>
        </label>
        <label>Monthly peak demand, oldest first
          <textarea rows={4} value={node.history} onChange={(e) => updateNode(node.id, { history: e.target.value })} />
        </label>
        <div className="section-label">Depends on</div>
        {others.length === 0 && <p className="hint">No other services yet.</p>}
        {others.map((o) => (
          <label key={o.id} className="check">
            <input type="checkbox" checked={deps.includes(o.id)} onChange={() => toggleDep(node.id, o.id)} />
            {o.label}
          </label>
        ))}
        <button className="danger" onClick={() => removeNode(node.id)}>Remove service</button>
      </div>
    );
  }

  if (node.type === "hardware") {
    return (
      <div className="editor">
        <h3>Hardware option</h3>
        <label>Name
          <input value={node.label} onChange={(e) => updateNode(node.id, { label: e.target.value })} />
        </label>
        <label>Capacity (demand units per machine)
          <input type="number" value={node.capacity} onChange={(e) => updateNode(node.id, { capacity: Number(e.target.value) })} />
        </label>
        <label>Price per machine
          <input type="number" value={node.price} onChange={(e) => updateNode(node.id, { price: Number(e.target.value) })} />
        </label>
        <label>Power draw (watts)
          <input type="number" value={node.power_watts} onChange={(e) => updateNode(node.id, { power_watts: Number(e.target.value) })} />
        </label>
        <button className="danger" onClick={() => removeNode(node.id)}>Remove option</button>
      </div>
    );
  }

  return (
    <div className="editor">
      <h3>Budget</h3>
      <label>Three-year budget
        <input type="number" value={node.amount} onChange={(e) => updateNode(node.id, { amount: Number(e.target.value) })} />
      </label>
      <label>Safety headroom (%)
        <input type="number" value={node.headroom} onChange={(e) => updateNode(node.id, { headroom: Number(e.target.value) })} />
      </label>
      <p className="hint">Headroom is extra capacity kept above the forecast peak.</p>
    </div>
  );
}

function ApprovalPanel({ plan, approvals, decide }) {
  if (!plan) {
    return (
      <div className="empty">
        <h3>No plan yet</h3>
        <p>Click Run plan. The agent will suggest hardware, and each suggestion will wait here for a decision.</p>
      </div>
    );
  }
  return (
    <div className="approvals">
      <div className="kpis">
        <div><span>Three-year cost</span><b>{money(plan.total_three_year_cost)}</b></div>
        <div><span>Budget</span><b>{money(plan.budget)}</b></div>
        <div className={plan.fits_budget ? "ok" : "bad"}>
          <span>Status</span><b>{plan.fits_budget ? "Fits budget" : "Over budget"}</b>
        </div>
      </div>
      <h3>Suggestions</h3>
      {plan.recommendations.map((r) => {
        const k = keyOf(r);
        const state = approvals[k];
        return (
          <div key={k} className={`rec ${state || ""}`}>
            <div className="rec-head">
              <b>{r.action}</b>
              {r.requires_approval
                ? <span className={`tag ${state || ""}`}>{state ? (state === "approved" ? "Approved" : "Rejected") : "Needs approval"}</span>
                : <span className="tag ok">No action needed</span>}
            </div>
            <div className="hint">{r.service}: {r.why}</div>
            {r.requires_approval && !state && (
              <div className="decide">
                <button className="primary" onClick={() => decide(k, "approved")}>Approve</button>
                <button className="ghost" onClick={() => decide(k, "rejected")}>Reject</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
