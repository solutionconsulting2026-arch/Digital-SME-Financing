import { useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { RHB_BRANCHES } from '../../mocks/fixtures';
import { useDraftStore } from '../../store/draftStore';
import { Field, inputBaseClass } from '../../components/Field';

/** Optional preferred branch, used if the customer prefers in-person signing later. */
export function PreferredBranch() {
  const draft = useDraftStore((s) => s.draft);
  const setPreferredBranchId = useDraftStore((s) => s.setPreferredBranchId);
  const [selectedState, setSelectedState] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  const states = useMemo(() => Array.from(new Set(RHB_BRANCHES.map((b) => b.state))), []);
  const cities = useMemo(
    () =>
      Array.from(
        new Set(
          RHB_BRANCHES.filter((b) => !selectedState || b.state === selectedState).map((b) => b.city)
        )
      ),
    [selectedState]
  );
  const branches = useMemo(
    () =>
      RHB_BRANCHES.filter(
        (b) =>
          (!selectedState || b.state === selectedState) &&
          (!selectedCity || b.city === selectedCity)
      ),
    [selectedState, selectedCity]
  );

  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
      <div className="flex items-center gap-2">
        <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
        <div>
          <h2 className="text-16 font-semibold text-ink">Preferred RHB branch (optional)</h2>
          <p className="text-12 text-muted">
            Choose a convenient branch if you prefer in-person signing later.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field id="branch-state" label="State">
          <select
            id="branch-state"
            value={selectedState}
            onChange={(e) => {
              setSelectedState(e.target.value);
              setSelectedCity('');
              setPreferredBranchId(undefined);
            }}
            className={inputBaseClass}
          >
            <option value="">All states</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </Field>

        <Field id="branch-city" label="City">
          <select
            id="branch-city"
            value={selectedCity}
            onChange={(e) => {
              setSelectedCity(e.target.value);
              setPreferredBranchId(undefined);
            }}
            className={inputBaseClass}
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field id="branch-select" label="Branch">
          <select
            id="branch-select"
            value={draft.preferredBranchId || ''}
            onChange={(e) => setPreferredBranchId(e.target.value || undefined)}
            className={inputBaseClass}
          >
            <option value="">No preference</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </section>
  );
}
