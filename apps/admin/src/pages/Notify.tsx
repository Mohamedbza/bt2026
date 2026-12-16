import { Icon } from '../components/icons';
import { createSignal, Show } from 'solid-js';
import { Field, toast, toastError } from '../components/ui';
import { post } from '../lib/api';
import { canWrite } from '../lib/session';

export default function Notify() {
  const [title, setTitle] = createSignal('');
  const [message, setMessage] = createSignal('');
  const [target, setTarget] = createSignal<'all' | 'some'>('all');
  const [ids, setIds] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const idList = () => [...new Set(ids().toUpperCase().split(/[\s,،]+/).filter(Boolean))];
  const ready = () => title().trim() && message().trim() && (target() === 'all' || idList().length);

  const send = async (e: Event) => {
    e.preventDefault();
    if (target() === 'all' && !confirm('سيصل هذا الإشعار إلى كل الأعضاء النشطين. إرسال؟')) return;
    setBusy(true);
    try {
      await post('/admin/notifications', { title: title().trim(), message: message().trim(), ...(target() === 'some' ? { userIds: idList() } : {}) });
      toast(target() === 'all' ? 'أُرسل الإشعار إلى كل الأعضاء.' : `أُرسل الإشعار إلى ${idList().length} عضو.`);
      setTitle('');
      setMessage('');
    } catch (x) {
      toastError(x);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div class="page-head">
        <div>
          <h1>إرسال إشعار</h1>
          <p>يظهر في صندوق إشعارات التطبيق، ويصل إشعاراً على الهاتف لمن فعّل الإشعارات.</p>
        </div>
      </div>
      <div class="dash-cols" style={{ 'align-items': 'start' }}>
        <form class="panel panel-pad stack" style={{ '--gap': '14px' }} onSubmit={send}>
          <Field label="العنوان">
            <input class="input" maxLength={120} value={title()} onInput={(e) => setTitle(e.currentTarget.value)} placeholder="مثال: دورة جديدة متوفرة" />
          </Field>
          <Field label="النص" hint={`${message().length} / 2000`}>
            <textarea class="textarea" maxLength={2000} value={message()} onInput={(e) => setMessage(e.currentTarget.value)} />
          </Field>
          <fieldset class="stack" style={{ border: 0, padding: 0, margin: 0, '--gap': '8px' }}>
            <legend class="section-title">إلى من؟</legend>
            <label class="check">
              <input type="radio" name="t" checked={target() === 'all'} onChange={() => setTarget('all')} />
              كل الأعضاء النشطين
            </label>
            <label class="check">
              <input type="radio" name="t" checked={target() === 'some'} onChange={() => setTarget('some')} />
              أعضاء محددون
            </label>
          </fieldset>
          <Show when={target() === 'some'}>
            <Field label="رموز الأعضاء" hint={`${idList().length} عضو. افصل بمسافة أو فاصلة.`}>
              <textarea class="textarea ltr" value={ids()} onInput={(e) => setIds(e.currentTarget.value)} placeholder="BT7K2M9Q BTX4RT8P" />
            </Field>
          </Show>
          <div>
            <button class="btn btn-primary" disabled={!canWrite() || !ready() || busy()}>
<Icon name="send" />
              {busy() ? 'جارٍ الإرسال…' : target() === 'all' ? 'أرسل إلى الجميع' : 'أرسل'}
            </button>
          </div>
        </form>
        <div class="stack">
          <div class="section-title">هكذا يظهر على الهاتف</div>
          <div class="phone-preview">
            <div class="note">
              <b>{title() || 'العنوان'}</b>
              <span class="muted">{message() || 'نص الإشعار'}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
