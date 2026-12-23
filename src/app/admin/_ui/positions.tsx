import { rank, type Position } from '@/lib/results/results-math';

/** Published totals for each position. Winners are only marked once the results are final. */
export default function Positions({ positions, final }: { positions: Position[]; final: boolean }) {
  return (
    <>
      {positions.map((p) => {
        const ranked = rank(p);
        return (
          <div key={p.id} className="ak-position">
            <h3>{p.title}</h3>
            {ranked.length === 0 && <p>No candidate totals.</p>}
            {ranked.map((c) => {
              const inSeats = final && c.votes > 0 && c.rank <= p.maxSelections;
              // A tie that runs past the last seat cannot be decided by the count alone.
              const tied = inSeats && ranked.filter((x) => x.votes >= c.votes).length > p.maxSelections;
              return (
                <div key={c.id} className="ak-row">
                  <b>{c.rank}.</b>
                  <span><b>{c.name}</b><small className="ak-sub">{c.party || 'No party'}</small></span>
                  <div className="ak-track" aria-hidden="true"><i style={{ width: `${Math.min(c.percent, 100)}%` }} /></div>
                  <span>{c.votes.toLocaleString()} votes ({c.percent}%)</span>
                  <span>{inSeats && <span className={`sm-badge ${tied ? 'ak-amber' : 'ak-green'}`}>{tied ? 'Tie' : 'Winner'}</span>}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
