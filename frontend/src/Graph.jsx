export default function Graph({ laid, selected, onSelect, layer }) {
  const { nodes, edges, width, height } = laid;
  const pos = Object.fromEntries(nodes.map((n) => [n.id, n]));
  if (nodes.length === 0) return <p className="hint">Nothing to show in this view yet.</p>;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="graph" role="img" aria-label={`${layer} view`}>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
        </marker>
      </defs>
      {edges.map((e, i) => {
        const a = pos[e.from], b = pos[e.to];
        if (!a || !b) return null;
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#64748b" strokeWidth="2"
              strokeDasharray={e.kind === "runs_on" ? "6 6" : undefined} markerEnd="url(#arrow)" />
            {e.label && <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6} textAnchor="middle" className="edge-label">{e.label}</text>}
          </g>
        );
      })}
      {nodes.map((n) => (
        <g key={n.id} transform={`translate(${n.x},${n.y})`} onClick={() => onSelect(n.id)} className="node">
          <rect x={-n.w / 2} y={-n.h / 2} width={n.w} height={n.h} rx="14" fill="#0c1424"
            stroke={n.id === selected ? "#ffffff" : n.color} strokeWidth={n.id === selected ? 3 : 2} />
          <text y="-6" textAnchor="middle" className="node-title">{n.label}</text>
          <text y="14" textAnchor="middle" className="node-sub">{n.sub}</text>
        </g>
      ))}
    </svg>
  );
}
