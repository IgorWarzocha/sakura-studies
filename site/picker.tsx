import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';

const defaultStudy = {
  id: 'astra',
  name: 'Astra 6',
  title: 'Komorebi',
  kind: 'diorama',
  path: '/models/astra/',
  estimatedCostUsd: 7.318266,
} as const;

// Pi session estimates in USD. Dioramas include their follow-up turns; landscapes include delegated agents.
const studies = [
  {
    id: 'astra-6-2',
    name: 'Astra 6.2',
    title: 'Sakura Garden',
    kind: 'diorama',
    path: '/models/astra-6-2/',
    estimatedCostUsd: 7.904608,
  },
  {
    id: 'sol-6-2',
    name: 'Sol 6.2',
    title: 'Sakura Sanctuary',
    kind: 'diorama',
    path: '/models/sol-6-2/',
    estimatedCostUsd: 0.9030456,
  },
  defaultStudy,
  {
    id: 'sol',
    name: 'Sol 6',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/sol/',
    estimatedCostUsd: 0.8586508,
  },
  {
    id: 'luna',
    name: 'Luna 6',
    title: 'Hana no Shima',
    kind: 'diorama',
    path: '/models/luna/',
    estimatedCostUsd: 0.04021076,
  },
  {
    id: 'sol-6-1',
    name: 'Sol 6.1',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/sol-6-1/',
    estimatedCostUsd: 2.5321264,
  },
  {
    id: 'terra-6-1',
    name: 'Terra 6.1',
    title: 'Sakura Sanctuary',
    kind: 'diorama',
    path: '/models/terra-6-1/',
    estimatedCostUsd: 0.1211836,
  },
  {
    id: 'terra-5-6',
    name: 'Terra 5.6',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/terra-5-6/',
    estimatedCostUsd: 0.629824,
  },
  {
    id: 'luna-5-6',
    name: 'Luna 5.6',
    title: 'Kasumi',
    kind: 'diorama',
    path: '/models/luna-5-6/',
    estimatedCostUsd: 0.17078344,
  },
  {
    id: 'sol-5-6',
    name: 'Sol 5.6',
    title: 'Hanami',
    kind: 'diorama',
    path: '/models/sol-5-6/',
    estimatedCostUsd: 1.6286016,
  },
  {
    id: 'astra-6-2-landscape',
    name: 'Astra 6.2',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/astra-6-2/landscape/',
    estimatedCostUsd: 5.981472,
  },
  {
    id: 'sol-6-2-landscape',
    name: 'Sol 6.2',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/sol-6-2-landscape/',
    estimatedCostUsd: 0.9615724,
  },
  {
    id: 'astra-6-landscape',
    name: 'Astra 6',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/astra-6-landscape/',
    estimatedCostUsd: 18.9497578,
  },
  {
    id: 'sol-6-landscape',
    name: 'Sol 6',
    title: 'The Sakura Path',
    kind: 'landscape',
    path: '/models/sol-6-landscape/',
    estimatedCostUsd: 4.1877976,
  },
  {
    id: 'luna-6-landscape',
    name: 'Luna 6',
    title: 'Hana no Shima',
    kind: 'landscape',
    path: '/models/luna-6-landscape/explore.html',
    estimatedCostUsd: 0.30432864,
  },
  {
    id: 'sol-6-1-landscape',
    name: 'Sol 6.1',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/sol-6-1-landscape/study.html',
    estimatedCostUsd: 5.9760108,
  },
  {
    id: 'terra-6-1-landscape',
    name: 'Terra 6.1',
    title: 'Sakura Valley',
    kind: 'landscape',
    path: '/models/terra-6-1-landscape/landscape.html',
    estimatedCostUsd: 0.2131126,
  },
] as const;

type StudyId = (typeof studies)[number]['id'];
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function currentStudy(): StudyId {
  const model = new URLSearchParams(location.search).get('model');
  return studies.find((study) => study.id === model)?.id ?? defaultStudy.id;
}

function App() {
  const [selected, setSelected] = useState(currentStudy);

  useEffect(() => {
    const syncFromUrl = () => setSelected(currentStudy());
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const study = studies.find((entry) => entry.id === selected) ?? defaultStudy;
  const url = `.${study.path}`;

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
            <button
              type="button"
              aria-pressed={study.kind === 'diorama'}
              onClick={() => study.kind !== 'diorama' && choose('astra')}
            >
              Dioramas
            </button>
            <button
              type="button"
              aria-pressed={study.kind === 'landscape'}
              onClick={() =>
                study.kind !== 'landscape' && choose('astra-6-landscape')
              }
            >
              Landscapes
            </button>
          </nav>
          <nav className="choices" aria-label="Choose a model">
            {studies
              .filter((entry) => entry.kind === study.kind)
              .map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="choice"
                  aria-pressed={selected === entry.id}
                  aria-label={`${entry.name}, estimated session cost ${usd.format(entry.estimatedCostUsd)}`}
                  onClick={() => choose(entry.id)}
                >
                  <span className="choice-name">{entry.name}</span>
                  <span className="choice-cost" aria-hidden="true">
                    ~{usd.format(entry.estimatedCostUsd)}
                  </span>
                </button>
              ))}
          </nav>
        </div>
        <a
          className="open-link"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open full view <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section
        className="preview"
        aria-label={`${study.name} ${study.kind} preview`}
      >
        <iframe
          key={study.id}
          src={url}
          title={`${study.name}: ${study.title} sakura ${study.kind}`}
          allow="fullscreen"
        />
      </section>
    </main>
  );
}

const root = document.getElementById('app');
if (!root) throw new Error('Missing Sakura picker root');
render(<App />, root);
