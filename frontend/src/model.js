// The graph is the single source of truth. The Context and Schematic layers are views of it.
export const money = (n) => (n == null ? "–" : Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 }));

export const DEFAULT_GRAPH = {
  nodes: [
    { id: "budget", type: "budget", label: "Three-year budget", amount: 60000, headroom: 20 },
    { id: "pay", type: "service", label: "Payments API", priority: 1, history: "300, 320, 345, 360, 390, 410, 430, 455, 470, 500, 520, 545" },
    { id: "portal", type: "service", label: "Customer portal", priority: 2, history: "180, 185, 190, 200, 205, 210, 220, 225, 230, 240, 245, 250" },
    { id: "batch", type: "service", label: "Reporting batch", priority: 4, history: "90, 95, 92, 100, 98, 105, 110, 108, 115, 118, 120, 125" },
    { id: "hw-small", type: "hardware", label: "Small VM", capacity: 100, price: 1200, power_watts: 90 },
    { id: "hw-std", type: "hardware", label: "Standard server", capacity: 450, price: 5200, power_watts: 280 },
    { id: "hw-dense", type: "hardware", label: "Dense server", capacity: 1900, price: 17500, power_watts: 650 },
  ],
  // { from, to } means "from depends on to"
  edges: [{ from: "portal", to: "pay" }],
};

export function buildPlanRequest(graph) {
  const budget = graph.nodes.find((n) => n.type === "budget");
  if (!budget) throw new Error("Add a budget box first.");
  const services = graph.nodes
    .filter((n) => n.type === "service")
    .map((n) => ({
      name: n.label,
      priority: Number(n.priority) || 3,
      history: String(n.history || "").split(",").map((x) => Number(x.trim())).filter((x) => !Number.isNaN(x)),
    }))
    .filter((s) => s.history.length > 0);
  if (services.length === 0) throw new Error("Add at least one service with a demand history.");
  const hardware = graph.nodes.filter((n) => n.type === "hardware");
  const req = { budget: Number(budget.amount), headroom: Number(budget.headroom) / 100, services };
  if (hardware.length) {
    req.catalog = hardware.map((h) => ({
      name: h.label,
      capacity: Number(h.capacity),
      price: Number(h.price),
      power_watts: Number(h.power_watts),
    }));
  }
  return req;
}

// Context layer: services and their priority, plus the budget.
// Schematic layer: services on the left, hardware on the right, and the plan's
// service-to-hardware links once a plan exists.
export function layoutGraph(graph, layer, plan) {
  const W = 920, H = 560, w = 200, h = 66;
  const services = graph.nodes.filter((n) => n.type === "service");
  const hardware = graph.nodes.filter((n) => n.type === "hardware");
  const budget = graph.nodes.find((n) => n.type === "budget");
  const out = [];
  const add = (n, x, y, sub, color, width = w) => out.push({ ...n, x, y, w: width, h, sub, color });

  if (layer === "schematic") {
    services.forEach((s, i) => add(s, 170, 90 + i * 140, `Priority ${s.priority}`, "#22c55e"));
    hardware.forEach((hw, i) => add(hw, 700, 90 + i * 140, `${hw.capacity} units · ${money(hw.price)}`, "#8b5cf6"));
  } else {
    services.forEach((s, i) =>
      add(s, 170 + (i % 2) * 260, 90 + Math.floor(i / 2) * 150, `Priority ${s.priority}`,
        s.priority <= 2 ? "#ef4444" : "#22c55e"));
    if (budget) add(budget, 760, 280, `${money(budget.amount)} over 3 years`, "#f59e0b", 200);
  }

  const ids = new Set(out.map((n) => n.id));
  const edges = graph.edges
    .filter((e) => ids.has(e.from) && ids.has(e.to))
    .map((e) => ({ from: e.from, to: e.to, kind: "depends" }));

  if (layer === "schematic" && plan) {
    plan.lines.forEach((l) => {
      const s = services.find((x) => x.label === l.service);
      const hw = hardware.find((x) => x.label === l.sku);
      if (s && hw) edges.push({ from: s.id, to: hw.id, kind: "runs_on", label: `${l.units} ×` });
    });
  }
  return { nodes: out, edges, width: W, height: H };
}
