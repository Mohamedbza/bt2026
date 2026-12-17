import { A, useNavigate, useParams } from '@solidjs/router';
import { createResource, Show } from 'solid-js';
import { get, loggedIn } from '../lib/api';
import type { Course, LibraryCourse } from '../lib/types';
import { t } from '../lib/i18n';
import { n } from '../lib/fmt';
import { addToCart, inCart } from '../lib/cart';
import { ErrorBox, Img, Loading, Price } from '../components/ui';
import { IBack, IClock, ICourse, IStar } from '../components/icons';
import { ACTIVATION_FEE } from '../lib/rules';
import { da } from '../lib/fmt';
import { BuyInfo } from '../components/PayInfo';

export default function CoursePage() {
  const params = useParams();
  const nav = useNavigate();
  const [c, { refetch }] = createResource(() => params.id, (id) => get<Course>(`/courses/${encodeURIComponent(id)}`));
  // 404 means not owned; any error here just hides the "owned" state.
  const [owned] = createResource(
    () => (loggedIn() ? params.id : false),
    (id) => get<LibraryCourse>(`/me/library/${encodeURIComponent(id as string)}`).catch(() => null),
  );

  const buy = () => {
    const x = c()!;
    if (!inCart('COURSE', x.id)) addToCart({ track: 'COURSE', id: x.id, title: x.title, image: x.imageUrl, price: x.price, quantity: 1 });
    nav('/cart');
  };

  return (
    <div class="container">
      <A href="/courses" class="back-link">
        <IBack size={18} class="flip" /> {t('nav.courses')}
      </A>
      <Show when={!c.error} fallback={<ErrorBox error={c.error} retry={refetch} />}>
        <Show when={c()} fallback={<div class="pd"><Loading rows={1} h={360} /></div>}>
          {(x) => (
            <div class="pd">
              <div style={{ 'max-width': '420px', width: '100%', 'margin-inline': 'auto' }}>
                <div style={{ 'aspect-ratio': '3/4', 'border-radius': 'var(--r-l)', overflow: 'hidden', background: '#eef1f7' }}>
                  <Img src={x().imageUrl} alt={x().title} eager />
                </div>
              </div>
              <div class="pd-info">
                <div style={{ display: 'grid', gap: '6px' }}>
                  <h1>{x().title}</h1>
                  <span class="muted">
                    {t('course.by')} {x().author}
                  </span>
                </div>
                <div class="facts">
                  <Show when={x().episodes > 0}>
                    <span>
                      <ICourse size={18} /> {t('course.episodes', { n: x().episodes })}
                    </span>
                  </Show>
                  <Show when={x().totalHours > 0}>
                    <span>
                      <IClock size={18} /> {t('course.hours', { n: n(x().totalHours) })}
                    </span>
                  </Show>
                  <Show when={x().rating > 0}>
                    <span class="num">
                      <IStar size={16} /> {x().rating.toFixed(1)}
                    </span>
                  </Show>
                </div>
                <Price value={x().price} large />
                <Show
                  when={owned()}
                  fallback={
                    <>
                      <div class="buybar buybar-sticky">
                        <button class="btn btn-buy" onClick={buy}>
                          {inCart('COURSE', x().id) ? t('course.inCart') : t('course.buy')}
                        </button>
                      </div>
                      <p class="muted" style={{ 'font-size': '13.5px' }}>
                        {t('cart.activation')}: <span class="num">{da(ACTIVATION_FEE.COURSE)}</span> — {t('cart.activation.d')}
                      </p>
                    </>
                  }
                >
                  <div class="alert alert-ok">{t('course.owned')}</div>
                  <A href="/account/courses" class="btn btn-navy">
                    {t('course.open')}
                  </A>
                </Show>
                <Show when={x().description}>
                  <p class="desc">{x().description}</p>
                </Show>
                <Show when={!owned()}>
                  <BuyInfo track="COURSE" />
                </Show>
              </div>
            </div>
          )}
        </Show>
      </Show>
    </div>
  );
}
