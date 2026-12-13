// §8.1/§8.5 — one tab strip for Missions, Inventory and Settings. Arrow keys move,
// Home/End jump, and the panel below is referenced by aria-controls.
import { useRef } from 'react';

export interface TabDef {
  id: string;
  label: string;
  badge?: number | string;
}

interface Props {
  tabs: TabDef[];
  active: string;
  label: string;
  onChange: (id: string) => void;
}

export function Tabs({ tabs, active, label, onChange }: Props) {
  const stripRef = useRef<HTMLDivElement>(null);

  const focusTab = (id: string) => {
    onChange(id);
    requestAnimationFrame(() => {
      stripRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${id}"]`)?.focus();
    });
  };

  return (
    <div className="tabs" role="tablist" aria-label={label} ref={stripRef}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          data-tab={tab.id}
          id={`tab-${tab.id}`}
          aria-selected={tab.id === active}
          aria-controls={`panel-${tab.id}`}
          tabIndex={tab.id === active ? 0 : -1}
          className={`tabs__tab${tab.id === active ? ' is-active' : ''}`}
          onClick={() => onChange(tab.id)}
          onKeyDown={(event) => {
            const index = tabs.findIndex((entry) => entry.id === active);
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              focusTab(tabs[(index + 1) % tabs.length].id);
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              focusTab(tabs[(index - 1 + tabs.length) % tabs.length].id);
            } else if (event.key === 'Home') {
              event.preventDefault();
              focusTab(tabs[0].id);
            } else if (event.key === 'End') {
              event.preventDefault();
              focusTab(tabs[tabs.length - 1].id);
            }
          }}
        >
          <span>{tab.label}</span>
          {tab.badge !== undefined && <span className="tabs__badge">{tab.badge}</span>}
        </button>
      ))}
    </div>
  );
}
