import { Icon } from '../components/icons';
import { useSearchParams } from '@solidjs/router';
import { createQuery, keepPreviousData, useQueryClient } from '@tanstack/solid-query';
import { createSignal, For, JSX, Show } from 'solid-js';
import { Empty, ErrorBox, Field, FormModal, Loading, Money, Pager, Search, Tabs, toast, toastError } from '../components/ui';
import { del, get, patch, post, upload } from '../lib/api';
import { n } from '../lib/fmt';
import { canWrite } from '../lib/session';
import { CLOTHING_SIZES, colorName, PALETTE, SHOE_SIZES, swatch } from '../lib/colors';
import type { Course, Page, Product } from '../lib/types';

type Kind = 'courses' | 'products';
const PAGE_SIZE = 20;

export default function Catalog() {
  const [params, setParams] = useSearchParams<{ kind?: Kind; q?: string; page?: string; new?: string }>();
  const kind = () => params.kind ?? 'courses';
  const page = () => Number(params.page ?? 1);
  const qc = useQueryClient();
  // ?new=1 (from the dashboard's quick actions) opens the add form straight away
  const [editing, setEditing] = createSignal<Course | Product | 'new' | null>(params.new ? 'new' : null);
  if (params.new) setParams({ new: undefined }, { replace: true });

  const list = createQuery(() => ({
    queryKey: ['catalog', kind(), params.q, page()],
    queryFn: () => get<Page<(Course | Product) & { _count?: { orders: number } }>>(`/admin/${kind()}`, { q: params.q, page: page(), pageSize: PAGE_SIZE, sort: 'newest' }),
    placeholderData: keepPreviousData,
  }));

  const remove = async (item: Course | Product) => {
    if (!confirm(`حذف «${item.title}»؟ إن كان عليه طلبات فسيُخفى من المتجر بدلاً من الحذف.`)) return;
    try {
      const r = await del<{ deleted: boolean; unpublished: boolean }>(`/admin/${kind()}/${item.id}`);
      toast(r.deleted ? 'حُذف.' : 'عليه طلبات سابقة، لذلك أُخفي من المتجر ولم يُحذف.');
      await qc.invalidateQueries({ queryKey: ['catalog'] });
    } catch (e) {
      toastError(e);
    }
  };
  const togglePublish = async (item: Course | Product) => {
    try {
      await patch(`/admin/${kind()}/${item.id}`, { published: !item.published });
      toast(item.published ? 'أُخفي من المتجر.' : 'نُشر في المتجر.');
      await qc.invalidateQueries({ queryKey: ['catalog'] });
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <>
      <div class="page-head">
        <div>
          <h1>الدورات والمنتجات</h1>
          <p>العمولات تُحسب من السعر الذي تحدده هنا، وقت قبول الطلب.</p>
        </div>
        <div class="row">
          <Search value={params.q ?? ''} onInput={(q) => setParams({ q: q || undefined, page: undefined })} placeholder="ابحث بالعنوان" />
          <Show when={canWrite()}>
            <button class="btn btn-primary" onClick={() => setEditing('new')}>
<Icon name="plus" />
              {kind() === 'courses' ? 'إضافة دورة' : 'إضافة منتج'}
            </button>
          </Show>
        </div>
      </div>
      <div style={{ 'margin-bottom': '14px' }}>
        <Tabs
          label="النوع"
          value={kind()}
          onChange={(k) => setParams({ kind: k === 'courses' ? undefined : k, page: undefined, q: undefined })}
          items={[
            { value: 'courses', label: 'الدورات' },
            { value: 'products', label: 'المنتجات' },
          ]}
        />
      </div>
      <Show when={!list.isError} fallback={<ErrorBox error={list.error} retry={() => list.refetch()} />}>
        <div class="panel">
          <Show when={list.data} fallback={<Loading rows={8} />}>
            <Show when={list.data!.items.length} fallback={<Empty title={kind() === 'courses' ? 'لا دورات بعد' : 'لا منتجات بعد'}>أضف أول عنصر ليظهر في المتجر.</Empty>}>
              <div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>العنوان</th>
                      <th>الحالة</th>
                      <Show when={kind() === 'products'}>
                        <th class="end">المخزون</th>
                      </Show>
                      <Show when={kind() === 'courses'}>
                        <th class="end">مبيعات</th>
                      </Show>
                      <th class="end">السعر</th>
                      <th>
                        <span class="sr-only">إجراءات</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={list.data!.items}>
                      {(it) => {
                        const img = () => ('imageUrl' in it ? it.imageUrl : it.images[0]);
                        return (
                          <tr>
                            <td>
                              <div class="row" style={{ 'flex-wrap': 'nowrap' }}>
                                <Show when={img()} fallback={<div class="thumb" />}>
                                  <img class="thumb" src={img()} alt="" loading="lazy" />
                                </Show>
                                <div>
                                  <div class="cell-title">{it.title}</div>
                                  <div class="cell-sub">
                                    {'code' in it ? <span class="ltr">{it.code}</span> : (it as Course).author}
                                    {it.category ? `، ${PRODUCT_CATEGORIES.find(([k]) => k === it.category)?.[1] ?? it.category}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>{it.published ? <span class="pill ok">منشور</span> : <span class="pill off">مخفي</span>}</td>
                            <Show when={kind() === 'products'}>
                              <td class="end num">{(it as Product).stock === null ? <span class="faint">غير محدود</span> : n((it as Product).stock)}</td>
                            </Show>
                            <Show when={kind() === 'courses'}>
                              <td class="end num">{n(it._count?.orders)}</td>
                            </Show>
                            <td class="end">
                              <Money v={it.price} />
                            </td>
                            <td class="end">
                              <Show when={canWrite()}>
                                <div class="row" style={{ '--gap': '4px', 'justify-content': 'flex-end', 'flex-wrap': 'nowrap' }}>
                                  <button class="btn btn-sm" onClick={() => setEditing(it)}>
<Icon name="edit" />
                                    تعديل
                                  </button>
                                  <button class={`btn btn-sm ${it.published ? 'btn-warn' : 'btn-ok'}`} onClick={() => togglePublish(it)}>
                                    <Icon name={it.published ? 'eyeOff' : 'eye'} />
                                    {it.published ? 'إخفاء' : 'نشر'}
                                  </button>
                                  <button class="btn btn-danger btn-sm" onClick={() => remove(it)}>
<Icon name="trash" />
                                    حذف
                                  </button>
                                </div>
                              </Show>
                            </td>
                          </tr>
                        );
                      }}
                    </For>
                  </tbody>
                </table>
              </div>
              <Pager page={page()} pageSize={PAGE_SIZE} total={list.data!.total} onPage={(p) => setParams({ page: p })} />
            </Show>
          </Show>
        </div>
      </Show>
      <Show when={editing()} keyed>
        {(e) =>
          kind() === 'courses' ? (
            <CourseForm item={e === 'new' ? null : (e as Course)} onClose={() => setEditing(null)} />
          ) : (
            <ProductForm item={e === 'new' ? null : (e as Product)} onClose={() => setEditing(null)} />
          )
        }
      </Show>
    </>
  );
}

/* ---------- shared form bits ---------- */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Upload-only: the admin picks or drops files; they go straight to storage. The first image is the cover. */
function ImagePicker(props: { purpose: 'course' | 'product'; images: string[]; onChange: (v: string[]) => void; max: number }) {
  const [uploading, setUploading] = createSignal(0);
  const [over, setOver] = createSignal(false);
  let input: HTMLInputElement | undefined;
  const room = () => props.max - props.images.length;

  const pick = async (list: FileList | null | undefined) => {
    const all = Array.from(list ?? []);
    if (!all.length) return;
    const bad = all.filter((f) => !IMAGE_TYPES.includes(f.type) || f.size > MAX_IMAGE_BYTES);
    if (bad.length) toast(`تم تجاهل ${bad.length} ملف: الصيغ المقبولة JPG وPNG وWEBP وحتى 10 ميغابايت.`);
    const files = all.filter((f) => !bad.includes(f)).slice(0, room());
    if (all.length - bad.length > files.length) toast(`الحد الأقصى ${props.max} صور.`);
    if (!files.length) return;
    setUploading(files.length);
    const done: string[] = [];
    // three at a time: fast on good connections without choking a phone on 4G
    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const i = next++;
        try {
          done[i] = await upload(files[i]!, props.purpose);
        } catch (e) {
          toastError(e);
        } finally {
          setUploading((n) => n - 1);
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    props.onChange([...props.images, ...done.filter(Boolean)]);
    if (input) input.value = '';
  };

  const makeCover = (i: number) => {
    const v = [...props.images];
    const [x] = v.splice(i, 1);
    props.onChange([x!, ...v]);
  };

  return (
    <div class="stack" style={{ '--gap': '8px' }}>
      <div class="images">
        <For each={props.images}>
          {(src, i) => (
            <figure>
              <img src={src} alt="" />
              <Show
                when={i() === 0}
                fallback={
                  <Show when={props.max > 1}>
                    <button type="button" class="cover-btn" onClick={() => makeCover(i())}>
                      اجعلها الغلاف
                    </button>
                  </Show>
                }
              >
                <Show when={props.max > 1}>
                  <span class="cover-tag">الغلاف</span>
                </Show>
              </Show>
              <button type="button" aria-label="إزالة الصورة" onClick={() => props.onChange(props.images.filter((_, j) => j !== i()))}>
                ×
              </button>
            </figure>
          )}
        </For>
        <For each={Array.from({ length: uploading() })}>
          {() => (
            <figure class="uploading" aria-label="جارٍ الرفع">
              <span class="spin" />
            </figure>
          )}
        </For>
      </div>
      <Show when={room() > 0}>
        <button
          type="button"
          class="dropzone"
          classList={{ over: over() }}
          disabled={uploading() > 0}
          onClick={() => input?.click()}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            pick(e.dataTransfer?.files);
          }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 16V4m0 0-4 4m4-4 4 4" />
            <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
          </svg>
          <b>{uploading() ? `جارٍ رفع ${uploading()}…` : props.max > 1 ? 'ارفع الصور' : 'ارفع الصورة'}</b>
          <small>
            {props.max > 1 ? `اضغط أو اسحب الصور هنا. يمكنك اختيار عدة صور معًا (متبقٍ ${room()}).` : 'اضغط أو اسحب الصورة هنا.'} JPG وPNG وWEBP حتى 10 ميغابايت.
          </small>
        </button>
        <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} multiple={props.max > 1} class="sr-only" tabIndex={-1} onChange={(e) => pick(e.currentTarget.files)} />
      </Show>
    </div>
  );
}

function OptionToggle(props: { label: string; hint?: string; on: boolean; set: (v: boolean) => void; children: JSX.Element }) {
  return (
    <div class="opt-box" classList={{ on: props.on }}>
      <label class="check" style={{ 'min-height': '28px' }}>
        <input type="checkbox" checked={props.on} onChange={(e) => props.set(e.currentTarget.checked)} />
        <span>
          {props.label}
          <Show when={props.hint && props.on}>
            <small class="faint" style={{ display: 'block' }}>{props.hint}</small>
          </Show>
        </span>
      </label>
      <Show when={props.on}>{props.children}</Show>
    </div>
  );
}

function ColorPicker(props: { values: string[]; onChange: (v: string[]) => void }) {
  const [custom, setCustom] = createSignal('#2c4486');
  const has = (c: string) => props.values.some((v) => swatch(v) === c);
  const toggle = (c: string) => props.onChange(has(c) ? props.values.filter((v) => swatch(v) !== c) : [...props.values, c]);
  return (
    <div class="stack" style={{ '--gap': '10px' }}>
      <div class="swatches" role="group" aria-label="الألوان">
        <For each={PALETTE}>
          {([hex, name]) => (
            <button type="button" class="sw" aria-pressed={has(hex)} title={name} aria-label={name} style={{ '--c': hex }} onClick={() => toggle(hex)} />
          )}
        </For>
      </div>
      <div class="row" style={{ '--gap': '8px' }}>
        <input type="color" class="color-input" value={custom()} onInput={(e) => setCustom(e.currentTarget.value)} aria-label="لون مخصص" />
        <button type="button" class="btn btn-sm" disabled={has(custom())} onClick={() => toggle(custom())}>
          أضف هذا اللون
        </button>
      </div>
      <Show when={props.values.length} fallback={<small class="faint">اختر لونًا واحدًا على الأقل، أو ألغِ هذا الخيار.</small>}>
        <div class="chips">
          <For each={props.values}>
            {(c) => (
              <span class="chip">
                <i class="dot" style={{ background: swatch(c) ?? 'transparent' }} />
                <bdi>{colorName(c)}</bdi>
                <button type="button" aria-label={`إزالة ${colorName(c)}`} onClick={() => props.onChange(props.values.filter((y) => y !== c))}>
                  ×
                </button>
              </span>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

/** Quick-pick sizes plus a free field for anything else. Keeps the preset order when saving. */
function OptionPicker(props: { presets: string[]; values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const sorted = (v: string[]) => {
    const rank = (x: string) => (props.presets.includes(x) ? props.presets.indexOf(x) : 1000);
    return [...v].sort((a, b) => rank(a) - rank(b));
  };
  const toggle = (x: string) => props.onChange(sorted(props.values.includes(x) ? props.values.filter((y) => y !== x) : [...props.values, x]));
  const extra = () => props.values.filter((x) => !props.presets.includes(x));
  return (
    <div class="stack" style={{ '--gap': '8px' }}>
      <div class="size-grid" role="group">
        <For each={props.presets}>
          {(x) => (
            <button type="button" class="size" aria-pressed={props.values.includes(x)} onClick={() => toggle(x)}>
              {x}
            </button>
          )}
        </For>
      </div>
      <ListInput values={extra()} onChange={(v) => props.onChange(sorted([...props.values.filter((x) => props.presets.includes(x)), ...v]))} placeholder={props.placeholder} />
    </div>
  );
}

function ListInput(props: { values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [v, setV] = createSignal('');
  const add = () => {
    const parts = v()
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length) props.onChange([...new Set([...props.values, ...parts])]);
    setV('');
  };
  return (
    <div class="stack" style={{ '--gap': '6px' }}>
      <input
        class="input"
        placeholder={props.placeholder}
        value={v()}
        onInput={(e) => setV(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.preventDefault(), add());
        }}
        onBlur={add}
      />
      <Show when={props.values.length}>
        <div class="chips">
          <For each={props.values}>
            {(x) => (
              <span class="chip">
                {x}
                <button type="button" aria-label={`إزالة ${x}`} onClick={() => props.onChange(props.values.filter((y) => y !== x))}>
                  ×
                </button>
              </span>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

function useSave(kind: Kind, id: string | undefined) {
  const qc = useQueryClient();
  return async (body: unknown) => {
    if (id) await patch(`/admin/${kind}/${id}`, body);
    else await post(`/admin/${kind}`, body);
    await qc.invalidateQueries({ queryKey: ['catalog'] });
    toast(id ? 'حُفظت التعديلات.' : 'أُضيف إلى المتجر.');
  };
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
function Row(props: { children: JSX.Element }) {
  return <div class="grid-3">{props.children}</div>;
}

/* ---------- course ---------- */
function CourseForm(props: { item: Course | null; onClose: () => void }) {
  const save = useSave('courses', props.item?.id);
  // admin list does not include contentUrl; fetch the full course when editing
  const full = createQuery(() => ({
    queryKey: ['course', props.item?.id],
    queryFn: () => get<Course>(`/admin/courses/${props.item!.id}`),
    enabled: !!props.item,
  }));
  const it = props.item;
  const [f, setF] = createSignal({
    title: it?.title ?? '',
    author: it?.author ?? '',
    description: it?.description ?? '',
    price: it ? String(it.price) : '',
    category: it?.category ?? '',
    episodes: it ? String(it.episodes) : '0',
    totalHours: it ? String(it.totalHours) : '0',
    rating: it ? String(it.rating) : '0',
    contentUrl: '',
    images: it?.imageUrl ? [it.imageUrl] : ([] as string[]),
    published: it?.published ?? true,
  });
  const set = <K extends keyof ReturnType<typeof f>>(k: K, v: ReturnType<typeof f>[K]) => setF({ ...f(), [k]: v });
  const content = () => f().contentUrl || full.data?.contentUrl || '';
  return (
    <FormModal
      open
      wide
      onClose={props.onClose}
      title={it ? `تعديل «${it.title}»` : 'دورة جديدة'}
      description={it ? 'تغيير السعر لا يؤثر على الطلبات المرسلة سابقاً؛ كل طلب يحتفظ بسعره.' : undefined}
      submitLabel={it ? 'احفظ التعديلات' : 'أضف الدورة'}
      disabled={!f().images.length || !content() || !Number.isInteger(num(f().price))}
      onSubmit={() =>
        save({
          title: f().title,
          author: f().author,
          description: f().description,
          price: num(f().price),
          category: f().category.trim() || null,
          episodes: Number(f().episodes) || 0,
          totalHours: Number(f().totalHours) || 0,
          rating: Number(f().rating) || 0,
          contentUrl: content(),
          imageUrl: f().images[0],
          published: f().published,
        })
      }
    >
      <div class="grid-2">
        <Field label="العنوان">
          <input class="input" required minLength={2} value={f().title} onInput={(e) => set('title', e.currentTarget.value)} />
        </Field>
        <Field label="المدرّب">
          <input class="input" required value={f().author} onInput={(e) => set('author', e.currentTarget.value)} />
        </Field>
      </div>
      <Field label="الوصف">
        <textarea class="textarea" required value={f().description} onInput={(e) => set('description', e.currentTarget.value)} />
      </Field>
      <Row>
        <Field label="السعر بالدينار" hint="بدون رسوم التفعيل (3000 دج تُضاف تلقائياً لغير المفعّلين).">
          <input class="input num" required inputMode="numeric" value={f().price} onInput={(e) => set('price', e.currentTarget.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="عدد الحلقات">
          <input class="input num" type="number" min={0} value={f().episodes} onInput={(e) => set('episodes', e.currentTarget.value)} />
        </Field>
        <Field label="عدد الساعات">
          <input class="input num" type="number" min={0} step="0.5" value={f().totalHours} onInput={(e) => set('totalHours', e.currentTarget.value)} />
        </Field>
      </Row>
      <div class="grid-2">
        <Field label="التصنيف (اختياري)">
          <input class="input" value={f().category} onInput={(e) => set('category', e.currentTarget.value)} />
        </Field>
        <Field label="التقييم (0 إلى 5)">
          <input class="input num" type="number" min={0} max={5} step="0.1" value={f().rating} onInput={(e) => set('rating', e.currentTarget.value)} />
        </Field>
      </div>
      <Field label="رابط المحتوى" hint="يراه فقط من اشترى الدورة وقُبل طلبه.">
        <input class="input ltr" type="url" required={!it} placeholder={full.data?.contentUrl ?? 'https://'} value={f().contentUrl} onInput={(e) => set('contentUrl', e.currentTarget.value)} />
      </Field>
      <Field label="صورة الغلاف">
        <ImagePicker purpose="course" max={1} images={f().images} onChange={(v) => set('images', v)} />
      </Field>
      <label class="check">
        <input type="checkbox" checked={f().published} onChange={(e) => set('published', e.currentTarget.checked)} />
        منشورة في المتجر
      </label>
    </FormModal>
  );
}

/* ---------- product ---------- */
/** Store categories (slugs the storefront translates and filters on). */
const PRODUCT_CATEGORIES: [string, string][] = [
  ['womenswear', 'ملابس نسائية'],
  ['manswear', 'ملابس رجالية'],
  ['accessories', 'إكسسوارات'],
  ['electronics', 'إلكترونيات'],
  ['electromenager', 'كهرومنزلي'],
  ['furniture', 'أثاث'],
  ['sports', 'رياضة'],
  ['books', 'كتب'],
];
function CategoryField(props: { value: string; onChange: (v: string) => void }) {
  const known = () => PRODUCT_CATEGORIES.some(([k]) => k === props.value);
  const [other, setOther] = createSignal(!!props.value && !PRODUCT_CATEGORIES.some(([k]) => k === props.value));
  return (
    <Field label="التصنيف" hint={other() ? 'تصنيف جديد يظهر في المتجر كما تكتبه.' : undefined}>
      <select
        class="select"
        required={!other()}
        value={other() ? '__other' : known() ? props.value : ''}
        onChange={(e) => {
          const v = e.currentTarget.value;
          setOther(v === '__other');
          props.onChange(v === '__other' ? '' : v);
        }}
      >
        <option value="" disabled>
          اختر التصنيف
        </option>
        <For each={PRODUCT_CATEGORIES}>{([k, label]) => <option value={k}>{label}</option>}</For>
        <option value="__other">أخرى…</option>
      </select>
      <Show when={other()}>
        <input class="input" required placeholder="اسم التصنيف" value={props.value} onInput={(e) => props.onChange(e.currentTarget.value.trim())} />
      </Show>
    </Field>
  );
}

function ProductForm(props: { item: Product | null; onClose: () => void }) {
  const save = useSave('products', props.item?.id);
  const it = props.item;
  const [f, setF] = createSignal({
    title: it?.title ?? '',
    description: it?.description ?? '',
    category: it?.category ?? '',
    price: it ? String(it.price) : '',
    stock: it?.stock === null || it?.stock === undefined ? '' : String(it.stock),
    rating: it ? String(it.rating) : '0',
    images: it?.images ?? ([] as string[]),
    colors: it?.colors ?? ([] as string[]),
    sizes: it?.sizes ?? ([] as string[]),
    shoeSizes: it?.shoeSizes ?? ([] as string[]),
    published: it?.published ?? true,
  });
  const set = <K extends keyof ReturnType<typeof f>>(k: K, v: ReturnType<typeof f>[K]) => setF({ ...f(), [k]: v });
  const [hasColors, setHasColors] = createSignal(false);
  const [hasSizes, setHasSizes] = createSignal(false);
  const [hasShoes, setHasShoes] = createSignal(false);
  return (
    <FormModal
      open
      wide
      onClose={props.onClose}
      title={it ? `تعديل «${it.title}»` : 'منتج جديد'}
      submitLabel={it ? 'احفظ التعديلات' : 'أضف المنتج'}
      disabled={!Number.isInteger(num(f().price))}
      onSubmit={() =>
        save({
          title: f().title,
          description: f().description,
          category: f().category,
          price: num(f().price),
          stock: f().stock.trim() === '' ? null : Number(f().stock),
          rating: Number(f().rating) || 0,
          images: f().images,
          colors: f().colors,
          sizes: f().sizes,
          shoeSizes: f().shoeSizes,
          published: f().published,
        })
      }
    >
      <div class="grid-2">
        <Field label="العنوان">
          <input class="input" required minLength={2} value={f().title} onInput={(e) => set('title', e.currentTarget.value)} />
        </Field>
        <CategoryField value={f().category} onChange={(v) => set('category', v)} />
      </div>
      <Field label="الوصف">
        <textarea class="textarea" required value={f().description} onInput={(e) => set('description', e.currentTarget.value)} />
      </Field>
      <Row>
        <Field label="السعر بالدينار" hint="بدون رسوم التفعيل (1500 دج).">
          <input class="input num" required inputMode="numeric" value={f().price} onInput={(e) => set('price', e.currentTarget.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="المخزون" hint="فارغ = غير محدود. يُخصم عند قبول الطلب.">
          <input class="input num" inputMode="numeric" value={f().stock} onInput={(e) => set('stock', e.currentTarget.value.replace(/\D/g, ''))} />
        </Field>
        <Field label="التقييم (0 إلى 5)">
          <input class="input num" type="number" min={0} max={5} step="0.1" value={f().rating} onInput={(e) => set('rating', e.currentTarget.value)} />
        </Field>
      </Row>
      <Field label="الصور (حتى 12)">
        <ImagePicker purpose="product" max={12} images={f().images} onChange={(v) => set('images', v)} />
      </Field>
      <div class="stack" style={{ '--gap': '10px' }}>
        <div class="section-title" style={{ margin: 0 }}>خيارات المنتج (اختيارية)</div>
        <OptionToggle label="هذا المنتج متوفر بعدة ألوان" hint="يختار الزبون اللون قبل الإضافة للسلة." on={f().colors.length > 0 || hasColors()} set={(v) => (setHasColors(v), !v && set('colors', []))}>
          <ColorPicker values={f().colors} onChange={(v) => set('colors', v)} />
        </OptionToggle>
        <OptionToggle label="له مقاسات ملابس" on={f().sizes.length > 0 || hasSizes()} set={(v) => (setHasSizes(v), !v && set('sizes', []))}>
          <OptionPicker presets={CLOTHING_SIZES} values={f().sizes} onChange={(v) => set('sizes', v)} placeholder="مقاس آخر، مثلًا 38 أو Free size" />
        </OptionToggle>
        <OptionToggle label="له مقاسات أحذية" on={f().shoeSizes.length > 0 || hasShoes()} set={(v) => (setHasShoes(v), !v && set('shoeSizes', []))}>
          <OptionPicker presets={SHOE_SIZES} values={f().shoeSizes} onChange={(v) => set('shoeSizes', v)} placeholder="مقاس آخر، مثلًا 36.5" />
        </OptionToggle>
      </div>
      <label class="check">
        <input type="checkbox" checked={f().published} onChange={(e) => set('published', e.currentTarget.checked)} />
        منشور في المتجر
      </label>
    </FormModal>
  );
}
