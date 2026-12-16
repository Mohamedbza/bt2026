import { A } from '@solidjs/router';
import { t } from '../lib/i18n';
import { Empty } from '../components/ui';

export default function NotFound() {
  return (
    <div class="container">
      <Empty text={t('notFound')}>
        <A href="/" class="btn btn-navy">
          {t('nav.home')}
        </A>
      </Empty>
    </div>
  );
}
