// The months in words. It gets the sums and nothing else, and the numbers were worked out here

import { useMemo } from 'preact/hooks';
import { moneyFacts, strangeIn } from '../shared/aijobs.ts';
import type { Money } from '../shared/money.ts';
import { Box, Spark, useAi, useRun } from '../ui/aibox.tsx';

export function InWords({ m, coin, day }: { m: Money; coin: string; day: string }) {
  const v = useAi();
  const r = useRun(v);
  const strange = useMemo(() => (r.job?.do === 'money' && !r.busy && r.text ? strangeIn(r.text, r.job.facts) : []), [r.job, r.busy, r.text]);
  if (!v || !m.entries.length) return null;
  return (
    <section class="ai-words" aria-label="In words">
      <div class="row"><h2 class="grow">In words</h2><button class="calm soft_ ai-go" disabled={r.busy} onClick={() => r.start({ do: 'money', facts: moneyFacts(m, coin, day) })}><Spark />{r.job ? 'Explain it again' : 'Explain my months'}</button></div>
      {!r.job && <p class="fine_">The AI gets the sums of each month and category, and no transaction, name or account.</p>}
      <Box r={r} v={v} wait="Looking at the sums">
        {strange.length > 0 && <p class="ai-note" role="note"><b>Look at {strange.length === 1 ? 'this number' : 'these numbers'} again: {strange.slice(0, 6).join(', ')}.</b> {strange.length === 1 ? 'It isn’t' : 'They aren’t'} among the sums that it got, so the AI may have made {strange.length === 1 ? 'it' : 'them'} up.</p>}
      </Box>
    </section>
  );
}
