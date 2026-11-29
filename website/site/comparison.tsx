import { render } from 'preact';
import { pickerLink, studies } from './studies';
import { totalTokens, usd } from './study-usage';

type CatalogEntry = (typeof studies)[number];
type Source = CatalogEntry['run']['source'];

const tokens = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumSignificantDigits: 3,
});

function RunCell({ study }: { study?: CatalogEntry }) {
  if (!study) return <td className="missing">Not published</td>;

  const cost = usd.format(study.run.estimatedCostUsd);
  const total = totalTokens(study.run.usage);
  return (
    <td>
      <a
        href={pickerLink(study.id)}
        aria-label={`${study.name} ${study.kind}: ${cost} estimated. Open preview`}
      >
        {cost}
      </a>
      <span
        className="token-count"
        title={`${total.toLocaleString('en-US')} tokens`}
      >
        {tokens.format(total)} tokens
      </span>
    </td>
  );
}

function RunTable({ source, label }: { source: Source; label: string }) {
  const cohort = studies.filter((study) => study.run.source === source);
  const dioramas = cohort.filter((study) => study.kind === 'diorama');
  return (
    <table className="run-table">
      <caption>{label}</caption>
      <thead>
        <tr>
          <th scope="col">Model</th>
          <th scope="col">Diorama</th>
          <th scope="col">Landscape</th>
        </tr>
      </thead>
      <tbody>
        {dioramas.map((diorama) => (
          <tr key={diorama.id}>
            <th scope="row">{diorama.name}</th>
            <RunCell study={diorama} />
            <RunCell
              study={cohort.find(
                (study) =>
                  study.kind === 'landscape' && study.name === diorama.name,
              )}
            />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Comparison() {
  return (
    <main className="comparison">
      <header className="comparison-header">
        <a
          className="icon-link"
          href="./"
          title="Back to Sakura studies"
          aria-label="Back to Sakura studies"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            aria-hidden="true"
          >
            <path d="m12 5-7 7 7 7M5 12h15" />
          </svg>
        </a>
        <h1>Cost and tokens</h1>
      </header>
      <div className="run-tables">
        <RunTable source="agy" label="Gemini 4 · Antigravity CLI" />
        <RunTable source="pi" label="GPT · Pi" />
      </div>
      <p className="comparison-note">
        Dioramas include both passes. Landscapes exclude diorama work. Pi
        totals include delegated calls where used. Token totals include cached
        input and thinking. Costs come from Pi estimates or the{' '}
        <a href="https://aistudio.google.com/docs/pricing">Google API rates</a>{' '}
        in effect on 29 November 2026.
      </p>
    </main>
  );
}

const root = document.getElementById('app');
if (!root) throw new Error('Missing Sakura comparison root');
render(<Comparison />, root);
