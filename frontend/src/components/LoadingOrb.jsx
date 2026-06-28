export default function LoadingOrb({ step }) {
  const steps = [
    { label: 'Fetching from NewsAPI & Reddit', icon: '📡' },
    { label: 'Running sentiment analysis (NLP)', icon: '🧠' },
    { label: 'Clustering into echo chambers', icon: '🔬' },
    { label: 'Rendering 3D reality map...', icon: '🌐' },
  ];

  return (
    <div className="loading-overlay">
      <div className="loading-orb-wrap">
        <div className="loading-ring loading-ring-1" />
        <div className="loading-ring loading-ring-2" />
        <div className="loading-ring loading-ring-3" />
        <div className="loading-core" />
      </div>

      <div className="loading-steps">
        {steps.map((s, i) => (
          <div
            key={i}
            className={`loading-step ${i < step ? 'done' : i === step ? 'active' : ''}`}
          >
            <div className="loading-step-icon">
              {i < step ? '✓' : i === step ? s.icon : ''}
            </div>
            <span>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
