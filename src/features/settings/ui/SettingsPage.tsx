import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { hasSample, loadSample, removeSample } from '@/features/gym/data/sample';
import { useActiveSession } from '@/features/gym/data/hooks';
import { Bolt } from '@/shared/ui/Bolt';
import { Button } from '@/shared/ui/Button';
import { cx } from '@/shared/ui/cx';
import { BackLink, Page, SectionTitle } from '@/shared/ui/layout';
import { ConfirmSheet } from '@/shared/ui/Sheet';
import { showToast } from '@/shared/ui/toast';
import { saveAccent } from '../data/settings.repo';
import { ACCENT_NAMES, ACCENTS } from '../domain/accents';
import { useSettings } from './accent';

export function SettingsPage() {
  const settings = useSettings();
  if (!settings) return null;

  return (
    <Page>
      <BackLink to="/">Home</BackLink>
      <h1 className="display text-[32px]">Settings</h1>

      <fieldset className="mt-6">
        <legend className="heading mb-3 text-[17px]">Color</legend>
        <div className="flex flex-col gap-2">
          {ACCENT_NAMES.map((name) => {
            const { label, fill, ink } = ACCENTS[name];
            const selected = settings.accent === name;
            return (
              <label
                key={name}
                className={cx(
                  'flex min-h-15 items-center gap-4 rounded-card px-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text',
                  selected ? 'bg-raised' : 'bg-surface',
                )}
              >
                <input type="radio" name="accent" value={name} checked={selected} onChange={() => void saveAccent(name)} className="sr-only" />
                <span className="grid size-10 place-items-center rounded-control" style={{ background: fill, color: ink }}>
                  <Bolt className="size-6" />
                </span>
                <span className="flex-1 font-semibold">{label}</span>
                {selected && <Check size={22} className="mr-1 text-accent-text" aria-hidden="true" />}
              </label>
            );
          })}
        </div>
      </fieldset>

      <StorageSection />
      <SampleSection />

      <section className="mt-8">
        <SectionTitle>Dates</SectionTitle>
        <p className="text-muted">Days follow {settings.timeZone.replace('_', ' ')} time. Weeks run from Monday to Sunday.</p>
      </section>

      <p className="mt-10 flex items-center gap-2 text-[15px] text-faint">
        <Bolt className="size-4" /> Prime {__APP_VERSION__}
      </p>
    </Page>
  );
}

function StorageSection() {
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted, () => {});
  }, []);

  return (
    <section className="mt-8">
      <SectionTitle>Your data</SectionTitle>
      <p className="text-muted">
        Everything is saved in this browser, on this device. There's no backup or sync yet, so clearing the site data deletes your
        history.
      </p>
      {persisted !== null && (
        <p className="mt-2 text-muted">
          {persisted
            ? 'The browser has agreed not to clear it on its own.'
            : 'The browser may clear it if the device runs low on space. Adding Prime to your home screen makes that less likely.'}
        </p>
      )}
    </section>
  );
}

function SampleSection() {
  const present = useLiveQuery(hasSample);
  const active = useActiveSession();
  const [confirming, setConfirming] = useState(false);
  if (present === undefined) return null;

  return (
    <section className="mt-8">
      <SectionTitle>Sample routines</SectionTitle>
      <p className="mb-3 text-muted">
        {present
          ? 'You have sample exercises, routines or a plan loaded. They never add workouts to your history.'
          : 'A small set of exercises, three routines and a plan in Spanish, to try the app.'}
      </p>
      {present ? (
        <Button block disabled={!!active} onClick={() => setConfirming(true)}>
          {active ? 'Finish your workout to remove it' : 'Remove sample'}
        </Button>
      ) : (
        <Button
          block
          onClick={async () => {
            await loadSample();
            showToast('Sample loaded');
          }}
        >
          Load sample
        </Button>
      )}
      {confirming && (
        <ConfirmSheet
          title="Remove the sample?"
          body="Sample items you've edited, trained with or added to your own routines stay. Your history doesn't change."
          confirmLabel="Remove sample"
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            setConfirming(false);
            await removeSample();
            showToast('Sample removed');
          }}
        />
      )}
    </section>
  );
}
