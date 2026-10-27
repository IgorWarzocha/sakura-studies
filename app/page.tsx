'use client';

import { useEffect, useState } from 'react';

const studies = [
  { id: 'astra', name: 'Astra 6', title: 'Komorebi', kind: 'diorama', path: '/models/astra/' },
  { id: 'sol', name: 'Sol 6', title: 'Hanami', kind: 'diorama', path: '/models/sol/' },
  { id: 'luna', name: 'Luna 6', title: 'Hana no Shima', kind: 'diorama', path: '/models/luna/' },
  { id: 'sol-6-1', name: 'Sol 6.1', title: 'Hanami', kind: 'diorama', path: '/models/sol-6-1/' },
  { id: 'terra-6-1', name: 'Terra 6.1', title: 'Sakura Sanctuary', kind: 'diorama', path: '/models/terra-6-1/' },
  { id: 'terra-5-6', name: 'Terra 5.6', title: 'Hanami', kind: 'diorama', path: '/models/terra-5-6/' },
  { id: 'luna-5-6', name: 'Luna 5.6', title: 'Kasumi', kind: 'diorama', path: '/models/luna-5-6/' },
  { id: 'sol-5-6', name: 'Sol 5.6', title: 'Hanami', kind: 'diorama', path: '/models/sol-5-6/' },
  { id: 'astra-6-landscape', name: 'Astra 6', title: 'Sakura Valley', kind: 'landscape', path: '/models/astra-6-landscape/' },
  { id: 'sol-6-landscape', name: 'Sol 6', title: 'The Sakura Path', kind: 'landscape', path: '/models/sol-6-landscape/' },
  { id: 'luna-6-landscape', name: 'Luna 6', title: 'Hana no Shima', kind: 'landscape', path: '/models/luna-6-landscape/explore.html' },
  { id: 'sol-6-1-landscape', name: 'Sol 6.1', title: 'Sakura Valley', kind: 'landscape', path: '/models/sol-6-1-landscape/' },
  { id: 'terra-6-1-landscape', name: 'Terra 6.1', title: 'Sakura Valley', kind: 'landscape', path: '/models/terra-6-1-landscape/landscape.html' },
] as const;

type StudyId = (typeof studies)[number]['id'];

function validStudy(value: string | null): StudyId {
  return studies.find((study) => study.id === value)?.id ?? 'astra';
}

export default function Home() {
  const [selected, setSelected] = useState<StudyId>('astra');

  useEffect(() => {
    const syncFromUrl = () => setSelected(validStudy(new URLSearchParams(location.search).get('model')));
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const study = studies.find((entry) => entry.id === selected)!;

  function choose(id: StudyId) {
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
        <div className="navigation">
          <nav className="kinds" aria-label="Choose a study type">
            <button type="button" aria-pressed={study.kind === 'diorama'} onClick={() => study.kind !== 'diorama' && choose('astra')}>
              Dioramas
            </button>
            <button type="button" aria-pressed={study.kind === 'landscape'} onClick={() => study.kind !== 'landscape' && choose('astra-6-landscape')}>
              Landscapes
            </button>
          </nav>
          <nav className="choices" data-kind={study.kind} aria-label="Choose a model">
            {studies.filter((entry) => entry.kind === study.kind).map((entry) => (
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
        </div>
        <a className="open-link" href={study.path} target="_blank" rel="noopener noreferrer">
          Open full view <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="preview" aria-label={`${study.name} ${study.kind} preview`}>
        <iframe
          key={study.id}
          src={study.path}
          title={`${study.name}: ${study.title} sakura ${study.kind}`}
          allow="fullscreen"
        />
      </section>
    </main>
  );
}
