import { useRouteError } from 'react-router';
import { Button } from '@/shared/ui/Button';
import { EmptyState, Page } from '@/shared/ui/layout';

export function ErrorPage() {
  const error = useRouteError();
  const detail = error instanceof Error ? error.message : null;
  return (
    <Page>
      <div className="pt-10">
        <EmptyState title="Something went wrong" action={<Button variant="primary" onClick={() => window.location.assign('/')}>Reload Prime</Button>}>
          Your saved data is still on this device. If this keeps happening, check that private browsing is off, because Prime needs
          to store data in the browser.
        </EmptyState>
        {detail && <p className="mt-4 text-[15px] text-faint">{detail}</p>}
      </div>
    </Page>
  );
}
