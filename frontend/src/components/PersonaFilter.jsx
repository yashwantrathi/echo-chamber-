/**
 * PersonaFilter
 * Lets the user simulate viewing results from a political persona's perspective.
 * Conservative → boosts right-biased docs; Progressive → boosts left-biased docs.
 * Pure frontend re-ranking — no extra API call needed.
 */
export default function PersonaFilter({ persona, onPersonaChange }) {
  const personas = [
    { id: 'progressive',  label: '🔵 Progressive',  color: '#3b82f6' },
    { id: 'centrist',     label: '⚪ Centrist',      color: '#94a3b8' },
    { id: 'conservative', label: '🔴 Conservative',  color: '#ef4444' },
  ];

  return (
    <div className="persona-bar">
      <span className="persona-bar-label">View as:</span>
      <div className="persona-btns">
        {personas.map(p => (
          <button
            key={p.id}
            id={`persona-btn-${p.id}`}
            className={`persona-btn ${persona === p.id ? 'active' : ''}`}
            style={{ '--persona-color': p.color }}
            onClick={() => onPersonaChange(persona === p.id ? null : p.id)}
            title={`Simulate a ${p.label} filter bubble`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {persona && (
        <span className="persona-active-hint">
          🔮 Showing results as seen by a <strong>{persona}</strong> reader
        </span>
      )}
    </div>
  );
}
