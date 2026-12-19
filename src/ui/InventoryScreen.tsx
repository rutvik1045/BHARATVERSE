// GDD §8.6 — inventory. Real items from the mission economy: category tabs, a
// grid with quantity badges, a detail sheet. Equip/use/drop say why they are
// unavailable instead of pretending (the gear system is post-slice).
import { useMemo, useState } from 'react';
import { useModalFocus } from './kit/modalFocus';


import { getContent } from '../utils/contentSchema';
import { useInventoryStore } from '../store/useInventoryStore';
import { useUiStore } from '../store/useUiStore';
import { Tabs } from './kit/Tabs';

type TabId = 'all' | 'weapon' | 'equipment' | 'collectible' | 'quest' | 'consumable';

const CATEGORY_LABEL: Record<string, string> = {
  weapon: 'Weapon',
  equipment: 'Equipment',
  collectible: 'Collectible',
  quest: 'Quest',
  consumable: 'Consumable',
};

export function InventoryScreen() {
  const items = useInventoryStore((state) => state.items);
  const coins = useInventoryStore((state) => state.coins);
  const closePanel = useUiStore((state) => state.closePanel);
  const content = getContent();
  const [tab, setTab] = useState<TabId>('all');
  const owned = useMemo(
    () =>
      content.items
        .filter((item) => (items[item.id] ?? 0) > 0)
        .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)),
    [content.items, items],
  );
  const visible = tab === 'all' ? owned : owned.filter((item) => item.category === tab);
  const [selectedId, setSelectedId] = useState<string | null>(owned[0]?.id ?? null);
  const selected = content.items.find((item) => item.id === selectedId) ?? visible[0] ?? null;

  const categoryCount = (category: string) =>
    owned.filter((item) => item.category === category).length;
  const panelRef = useModalFocus<HTMLDivElement>();

  return (
    <div
      ref={panelRef}
      className="modal" role="dialog" aria-modal="true" aria-label="Inventory">
      <section className="panel panel--wide inventory">
        <header className="panel__header">
          <div>
            <p className="eyebrow">Satchel</p>
            <h2>Inventory</h2>
          </div>
          <div className="inventory__coins" aria-label={`${coins} coins`}>
            <span className="chip chip--brass">{coins} coins</span>
            <button type="button" className="btn btn--ghost" onClick={closePanel}>
              Back
            </button>
          </div>
        </header>

        <div className="inventory__layout">
          <aside className="inventory__figure" aria-label="Character preview">
            <div className="inventory__silhouette" aria-hidden="true">
              <span className="inventory__silhouette-head" />
              <span className="inventory__silhouette-body" />
              <span className="inventory__silhouette-wrap" />
            </div>
            <p className="muted small">
              Procedural placeholder figure (§5.1). The rigged mesh and clip set are Phase 3/4 work;
              the slice does not pretend to show gear on a body it does not have yet.
            </p>
            <p className="muted small">
              {owned.length === 0 ? 'Empty satchel' : `${owned.length} item types · ${coins} coins`}
            </p>
          </aside>

          <div className="inventory__main">
            <Tabs
              label="Item categories"
              active={tab}
              onChange={(id) => setTab(id as TabId)}
              tabs={[
                { id: 'all', label: 'All', badge: owned.length },
                { id: 'weapon', label: 'Weapons', badge: categoryCount('weapon') },
                { id: 'equipment', label: 'Gear', badge: categoryCount('equipment') },
                { id: 'collectible', label: 'Relics', badge: categoryCount('collectible') },
                { id: 'quest', label: 'Quest', badge: categoryCount('quest') },
                { id: 'consumable', label: 'Items', badge: categoryCount('consumable') },
              ]}
            />

            {visible.length === 0 ? (
              <p className="muted">
                Nothing in this category. Quest items arrive through missions; the market has no
                shop yet.
              </p>
            ) : (
              <ul
                className="inventory__grid"
                role="tabpanel"
                id={`panel-${tab}`}
                aria-labelledby={`tab-${tab}`}
              >
                {visible.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`inventory__cell${selected?.id === item.id ? ' is-selected' : ''}`}
                      onClick={() => setSelectedId(item.id)}
                      aria-pressed={selected?.id === item.id}
                    >
                      <span className={`inventory__icon inventory__icon--${item.category}`} aria-hidden="true">
                        {item.name.slice(0, 1)}
                      </span>
                      <span className="inventory__cell-name">{item.name}</span>
                      <span className="inventory__qty">×{items[item.id] ?? 0}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className="inventory__detail" aria-live="polite">
            {selected ? (
              <>
                <h3>{selected.name}</h3>
                <p className="inventory__meta">
                  <span className="chip">{CATEGORY_LABEL[selected.category] ?? selected.category}</span>
                  <span className={`chip chip--rarity-${selected.rarity}`}>{selected.rarity}</span>
                </p>
                <p className="muted">{selected.description}</p>
                {selected.stats && (
                  <dl className="inventory__stats">
                    {Object.entries(selected.stats).map(([key, value]) => (
                      <div key={key}>
                        <dt>{key.replace(/([A-Z])/g, ' $1').toLowerCase()}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div className="inventory__actions">
                  <button
                    type="button"
                    className="btn"
                    disabled
                    title="Equipping lands with the gear system (post-slice). The sword is always in hand."
                  >
                    {selected.usable === 'consume' ? 'Use' : 'Equip'}
                    <span className="btn__sub">Post-slice</span>
                  </button>
                  {selected.dropable && (
                    <button
                      type="button"
                      className="btn btn--ghost"
                      disabled
                      title="Dropping items is not in the slice; the satchel is the only container."
                    >
                      Drop
                    </button>
                  )}
                </div>
                <p className="muted small">
                  {selected.dropable
                    ? 'Quest-critical items cannot be dropped; everything else stays in the satchel until the economy lands.'
                    : 'Quest item — cannot be dropped or sold.'}
                </p>
              </>
            ) : (
              <p className="muted">Select an item to inspect it.</p>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}
