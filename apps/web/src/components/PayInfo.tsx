import { A } from '@solidjs/router';
import { For, Show, type JSX } from 'solid-js';
import { lang } from '../lib/i18n';
import { BANK, PAYMENT_NOTICE_URL, POSTAL } from '../lib/config';
import { ACTIVATION_FEE } from '../lib/rules';
import { da } from '../lib/fmt';
import { CopyButton } from './ui';

/** Texts from the mobile app (product/course pages, checkout, terms), Arabic + French. */
const T = {
  ar: {
    bank: 'تحويل بنكي (الطريقة الأساسية)',
    bankName: 'البنك',
    holder: 'صاحب الحساب',
    bankCode: 'رمز البنك',
    agency: 'رمز الوكالة',
    key: 'المفتاح',
    domiciliation: 'الوكالة',
    rib: 'RIB',
    postal: 'في الحالات الاستثنائية: الحساب البريدي',
    postalD: 'تحويل إلى الحساب الجاري CCP أو عبر بريدي موب.',
    ccp: 'الحساب الجاري CCP',
    baridimob: 'بريدي موب (RIP)',
    notice: 'وثيقة معلومات الدفع الرسمية (PDF)',
    rights: 'حقوق الاشتراك',
    payment: 'طريقة الدفع',
    delivery: 'طريقة التوصيل',
    policy: 'سياسة الطلب والاسترداد',
    rightsProduct: [
      `يتم دفع اشتراك المنتجات مرة واحدة كل 12 شهرًا. سعر الاشتراك: ${da(ACTIVATION_FEE.PRODUCT)}.`,
      'يُضاف الاشتراك تلقائيًا مع أول شراء أو بعد انتهاء الاشتراك، ويمنحك عمولات على مشتريات شبكتك.',
    ],
    rightsCourse: [
      `أول دورة تتضمن اشتراك الدورات (${da(ACTIVATION_FEE.COURSE)}) صالح لسنة، ويُدفع تلقائيًا مع شراء الدورة.`,
      'يمنحك الاشتراك عمولات على مشتريات شبكتك. إذا كان اشتراكك مفعّلًا لا تدفع إلا سعر الدورة.',
    ],
    paySteps: [
      'حوّل المبلغ الإجمالي إلى حساب الشركة: تحويل بنكي، أو إلى الحساب الجاري CCP، أو عبر بريدي موب.',
      'التقط صورة واضحة للوصل يظهر فيها المبلغ والتاريخ.',
      'أرفق صورة الوصل في صفحة السلة وأرسل الطلب.',
      'يراجع فريقنا الوصل ويؤكد طلبك، وتصلك رسالة في الإشعارات.',
    ],
    courseAfter: 'تظهر الدورة في مكتبتك بعد تأكيد الطلب.',
    deliveryLines: ['توصيل عادي: 24 ساعة – 48 ساعة في أيام العمل.', 'التوصيل لكل الولايات بعد قبول الطلب.'],
    policyLines: [
      'لا يُعتبر الطلب مؤكدًا إلا بعد التحقق من وصل الدفع. الوصل غير الواضح أو الذي لا يطابق المبلغ يؤدي إلى رفض الطلب.',
      'جميع الأسعار معروضة بالدينار الجزائري. المدفوعات غير قابلة للاسترداد إلا في الحالات المحددة في سياسة الاسترداد.',
      'يمكنك طلب استرداد المال خلال 7 أيام من تاريخ الشراء إذا لم تكن راضيًا عن المحتوى. يجب تقديم طلب الاسترداد عبر البريد الإلكتروني.',
      'جميع المحتويات التعليمية محمية بحقوق النشر، ويحظر نسخها أو توزيعها دون إذن كتابي مسبق.',
    ],
    terms: 'اقرأ الشروط والأحكام كاملة',
  },
  fr: {
    bank: 'Virement bancaire (moyen principal)',
    bankName: 'Banque',
    holder: 'Titulaire',
    bankCode: 'Code banque',
    agency: 'Code d’agence',
    key: 'Clé',
    domiciliation: 'Domiciliation',
    rib: 'RIB',
    postal: 'Cas exceptionnels : compte postal',
    postalD: 'Virement CCP ou paiement BaridiMob.',
    ccp: 'Compte CCP',
    baridimob: 'BaridiMob (RIP)',
    notice: 'Note officielle de paiement (PDF)',
    rights: 'Droits d’abonnement',
    payment: 'Mode de paiement',
    delivery: 'Livraison',
    policy: 'Conditions de commande et de remboursement',
    rightsProduct: [
      `L’abonnement produits se paie une fois tous les 12 mois. Prix : ${da(ACTIVATION_FEE.PRODUCT)}.`,
      'Il est ajouté automatiquement au premier achat ou après expiration, et vous donne des commissions sur les achats de votre réseau.',
    ],
    rightsCourse: [
      `La première formation inclut l’abonnement formations (${da(ACTIVATION_FEE.COURSE)}), valable un an, payé avec la formation.`,
      'Il vous donne des commissions sur les achats de votre réseau. Abonnement actif : vous ne payez que le prix de la formation.',
    ],
    paySteps: [
      'Virez le montant total sur le compte de la société : virement bancaire, compte CCP ou BaridiMob.',
      'Prenez une photo nette du reçu, montant et date visibles.',
      'Ajoutez la photo du reçu dans le panier et envoyez la commande.',
      'Notre équipe vérifie le reçu et valide la commande ; vous êtes notifié.',
    ],
    courseAfter: 'La formation apparaît dans votre bibliothèque après validation.',
    deliveryLines: ['Livraison standard : 24 h – 48 h (jours ouvrables).', 'Livraison dans toutes les wilayas après validation.'],
    policyLines: [
      'Une commande n’est confirmée qu’après vérification du reçu. Un reçu illisible ou d’un montant différent entraîne le refus.',
      'Prix en dinars algériens. Les paiements ne sont pas remboursables, sauf dans les cas prévus par la politique de remboursement.',
      'Vous pouvez demander un remboursement dans les 7 jours suivant l’achat si le contenu ne vous convient pas, par e-mail.',
      'Les contenus de formation sont protégés ; toute copie ou diffusion sans autorisation écrite est interdite.',
    ],
    terms: 'Lire les conditions générales',
  },
};
export const payText = () => T[lang()];

function Row(p: { k: string; v: string; copy?: boolean }) {
  return (
    <div class="pay-row">
      <div>
        <div class="k">{p.k}</div>
        <div class="v ltr">{p.v}</div>
      </div>
      <Show when={p.copy}>
        <CopyButton text={p.v} />
      </Show>
    </div>
  );
}

/** Company accounts with copy buttons: AGB bank transfer first, then the postal account. */
export function PaymentAccounts() {
  const x = payText;
  return (
    <div class="pay">
      <h4 class="pay-h">{x().bank}</h4>
      <div class="pay-row">
        <div>
          <div class="k">{x().bankName}</div>
          <div class="v pay-text">{BANK.bank}</div>
        </div>
      </div>
      <div class="pay-row">
        <div>
          <div class="k">{x().holder}</div>
          <div class="v pay-text">{BANK.holder}</div>
        </div>
      </div>
      <Row k={x().rib} v={BANK.rib} copy />
      <div class="pay-grid">
        <Row k={x().bankCode} v={BANK.bankCode} />
        <Row k={x().agency} v={BANK.agency} />
        <Row k={x().key} v={BANK.key} />
        <Row k={x().domiciliation} v={BANK.domiciliation} />
      </div>

      <h4 class="pay-h">{x().postal}</h4>
      <p class="muted" style={{ 'font-size': '13px', margin: 0 }}>
        {x().postalD}
      </p>
      <div class="pay-row">
        <div>
          <div class="k">{x().holder}</div>
          <div class="v pay-text">{POSTAL.holder}</div>
        </div>
      </div>
      <div class="pay-grid">
        <Row k={x().ccp} v={POSTAL.ccp} copy />
        <Row k={`${x().key} CCP`} v={POSTAL.ccpKey} />
      </div>
      <Row k={x().baridimob} v={POSTAL.rip} copy />
      <a class="btn-text" href={PAYMENT_NOTICE_URL} target="_blank" rel="noopener" style={{ 'font-size': '13.5px' }}>
        {x().notice}
      </a>
    </div>
  );
}

function Section(p: { title: string; open?: boolean; children: JSX.Element }) {
  return (
    <details class="info-sec" open={p.open}>
      <summary>{p.title}</summary>
      <div class="info-body">{p.children}</div>
    </details>
  );
}

const List = (p: { items: string[]; ordered?: boolean }) =>
  p.ordered ? (
    <ol>
      <For each={p.items}>{(i) => <li>{i}</li>}</For>
    </ol>
  ) : (
    <ul>
      <For each={p.items}>{(i) => <li>{i}</li>}</For>
    </ul>
  );

/** Notes under the buy button on product and course pages (same sections as the app). */
export function BuyInfo(p: { track: 'PRODUCT' | 'COURSE' }) {
  const x = payText;
  return (
    <div class="info-acc">
      <Section title={x().rights}>
        <List items={p.track === 'PRODUCT' ? x().rightsProduct : x().rightsCourse} />
      </Section>
      <Section title={x().payment} open>
        <List items={x().paySteps} ordered />
        <Show when={p.track === 'COURSE'}>
          <p class="muted">{x().courseAfter}</p>
        </Show>
        <PaymentAccounts />
      </Section>
      <Show when={p.track === 'PRODUCT'}>
        <Section title={x().delivery}>
          <List items={x().deliveryLines} />
        </Section>
      </Show>
      <Section title={x().policy}>
        <List items={x().policyLines} />
        <A href="/terms" class="btn-text">
          {x().terms}
        </A>
      </Section>
    </div>
  );
}
