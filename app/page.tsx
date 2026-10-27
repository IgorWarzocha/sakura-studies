'use client';

import { useEffect, useState } from 'react';

const gardens = [
  { id: 'astra', name: 'Astra 6', title: 'Komorebi' },
  { id: 'sol', name: 'Sol 6', title: 'Hanami' },
  { id: 'luna', name: 'Luna 6', title: 'Hana no Shima' },
  { id: 'sol-6-1', name: 'Sol 6.1', title: 'Hanami' },
  { id: 'terra-6-1', name: 'Terra 6.1', title: 'Sakura Sanctuary' },
  { id: 'terra-5-6', name: 'Terra 5.6', title: 'Hanami' },
  { id: 'luna-5-6', name: 'Luna 5.6', title: 'Kasumi' },
  { id: 'sol-5-6', name: 'Sol 5.6', title: 'Hanami' },
] as const;

type GardenId = (typeof gardens)[number]['id'];

function validGarden(value: string | null): GardenId {
  return gardens.find((garden) => garden.id === value)?.id ?? 'astra';
}

export default function Home() {
  const [selected, setSelected] = useState<GardenId>('astra');

  useEffect(() => {
    const syncFromUrl = () => setSelected(validGarden(new URLSearchParams(location.search).get('model')));
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const garden = gardens.find((entry) => entry.id === selected)!;

  function choose(id: GardenId) {
    if (id === selected) return;
    const url = new URL(location.href);
    url.searchParams.set('model', id);
    history.pushState(null, '', url);
    setSelected(id);
  }

  return (
    <main className="picker">
      <header className="masthead">
        <div className="identity">
          <h1>Sakura studies</h1>
        </div>
        <nav className="choices" aria-label="Choose a model">
          {gardens.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="choice"
              aria-pressed={selected === entry.id}
              onClick={() => choose(entry.id)}
            >
              <span className="choice-name">{entry.name}</span>
            </button>
          ))}
        </nav>
        <a className="open-link" href={`/models/${garden.id}/`} target="_blank" rel="noopener noreferrer">
          Open full view <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="preview" aria-label={`${garden.name} garden preview`}>
        <iframe
          key={garden.id}
          src={`/models/${garden.id}/`}
          title={`${garden.name}: ${garden.title} sakura diorama`}
          allow="fullscreen"
        />
      </section>
    </main>
  );
}
