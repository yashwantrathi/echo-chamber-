import { useState } from 'react';

const SUGGESTIONS = [
  'Climate Change', 'Universal Basic Income', 'AI replacing jobs',
  'Cryptocurrency', 'Immigration policy', 'Nuclear Energy',
];

export default function SearchBar({ onSearch, disabled }) {
  const [value, setValue] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (value.trim() && !disabled) onSearch(value.trim());
  };

  return (
    <div className="search-wrapper">
      <form className="search-bar" onSubmit={handleSubmit}>
        {/* Search icon */}
        <svg className="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
        </svg>

        <input
          className="search-input"
          type="text"
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="Search any controversial topic..."
          autoFocus
          disabled={disabled}
          aria-label="Search query"
          id="main-search-input"
        />

        <button className="search-btn" type="submit" disabled={!value.trim() || disabled} aria-label="Search">
          →
        </button>
      </form>

      <div className="search-suggestions" role="list" aria-label="Suggested searches">
        {SUGGESTIONS.map(s => (
          <button
            key={s}
            className="suggestion-chip"
            onClick={() => { setValue(s); onSearch(s); }}
            disabled={disabled}
            role="listitem"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
