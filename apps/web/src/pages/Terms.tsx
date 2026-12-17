import { For } from 'solid-js';
import { lang } from '../lib/i18n';
import { COMPANY } from '../lib/config';

/** Terms and conditions, same text as the mobile app (Settings → الشروط و الأحكام). */
const ar: [string, string][] = [
  ['1. قبول الشروط', 'باستخدام منصة Business Titans، فإنك توافق على الالتزام بهذه الشروط والأحكام. إذا كنت لا توافق على أي جزء من هذه الشروط، يرجى عدم استخدام المنصة.'],
  ['2. وصف الخدمة', 'توفر Business Titans منصة تعليمية عبر الإنترنت تقدم دورات تدريبية في مجال الأعمال والتجارة، إضافة إلى متجر منتجات. نحن نقدم محتوى تعليميًا عالي الجودة من خبراء محترفين.'],
  ['3. التسجيل والحساب', 'يجب أن يكون عمرك 18 عامًا أو أكثر لإنشاء حساب. أنت مسؤول عن الحفاظ على سرية معلومات تسجيل الدخول الخاصة بك وعدم مشاركتها مع أي شخص آخر.'],
  ['4. المحتوى التعليمي', 'جميع المحتويات التعليمية محمية بحقوق النشر. يحظر نسخ أو توزيع أو إعادة إنتاج أي محتوى دون إذن كتابي مسبق.'],
  ['5. الدفع والاشتراكات', 'جميع الأسعار معروضة بالعملة المحلية وتشمل الضرائب المطبقة. يتم الدفع بتحويل إلى حساب الشركة ثم إرسال صورة الوصل، ولا يُؤكد الطلب إلا بعد التحقق منه. المدفوعات غير قابلة للاسترداد إلا في الحالات المحددة في سياسة الاسترداد.'],
  ['6. سياسة الاسترداد', 'يمكنك طلب استرداد المال خلال 7 أيام من تاريخ الشراء إذا لم تكن راضيًا عن المحتوى. يجب تقديم طلب الاسترداد عبر البريد الإلكتروني.'],
  ['7. الخصوصية', 'نحن نحترم خصوصيتك ونلتزم بحماية معلوماتك الشخصية.'],
  ['8. الاستخدام المقبول', 'يجب استخدام المنصة لأغراض تعليمية مشروعة فقط. يحظر استخدامها لأي نشاط غير قانوني أو ضار.'],
  ['9. الملكية الفكرية', 'جميع المحتويات والعلامات التجارية والشعارات مملوكة لشركة Business Titans أو شركائها. يحظر استخدامها دون إذن.'],
  ['10. إلغاء الحساب', 'يمكننا إلغاء حسابك في أي وقت إذا انتهكت هذه الشروط. يمكنك أيضًا طلب إلغاء حسابك في أي وقت.'],
  ['11. التحديثات والتغييرات', 'نحتفظ بالحق في تحديث هذه الشروط في أي وقت. سيتم إشعارك بأي تغييرات جوهرية عبر المنصة أو البريد الإلكتروني.'],
  ['12. المسؤولية القانونية', 'لا نتحمل المسؤولية عن أي أضرار مباشرة أو غير مباشرة ناتجة عن استخدام المنصة. استخدامك للمنصة على مسؤوليتك الخاصة.'],
  ['13. القانون المطبق', 'تخضع هذه الشروط لقوانين الجمهورية الجزائرية. أي نزاعات تُحل في المحاكم المختصة في الجزائر.'],
];

const fr: [string, string][] = [
  ['1. Acceptation', 'En utilisant Business Titans, vous acceptez ces conditions générales. Si vous n’en acceptez pas une partie, n’utilisez pas la plateforme.'],
  ['2. Le service', 'Business Titans est une plateforme de formation en ligne (affaires et commerce) avec une boutique de produits, animée par des professionnels.'],
  ['3. Inscription et compte', 'Vous devez avoir 18 ans ou plus. Vous êtes responsable de la confidentialité de vos identifiants et ne devez pas les partager.'],
  ['4. Contenu de formation', 'Tous les contenus sont protégés par le droit d’auteur. Toute copie, diffusion ou reproduction sans autorisation écrite est interdite.'],
  ['5. Paiement et abonnements', 'Les prix sont affichés en dinars algériens, taxes comprises. Le paiement se fait par virement sur le compte de la société, puis envoi du reçu ; la commande n’est confirmée qu’après vérification. Les paiements ne sont pas remboursables, sauf cas prévus ci-dessous.'],
  ['6. Remboursement', 'Vous pouvez demander un remboursement dans les 7 jours suivant l’achat si le contenu ne vous convient pas. La demande se fait par e-mail.'],
  ['7. Confidentialité', 'Nous respectons votre vie privée et protégeons vos données personnelles.'],
  ['8. Usage acceptable', 'La plateforme doit servir à des fins de formation légitimes ; toute activité illégale ou nuisible est interdite.'],
  ['9. Propriété intellectuelle', 'Contenus, marques et logos appartiennent à Business Titans ou à ses partenaires et ne peuvent être utilisés sans autorisation.'],
  ['10. Résiliation', 'Nous pouvons fermer un compte qui enfreint ces conditions. Vous pouvez aussi demander la fermeture de votre compte à tout moment.'],
  ['11. Modifications', 'Nous pouvons modifier ces conditions ; les changements importants vous seront notifiés.'],
  ['12. Responsabilité', 'Nous ne sommes pas responsables des dommages directs ou indirects liés à l’utilisation de la plateforme.'],
  ['13. Droit applicable', 'Ces conditions sont régies par le droit algérien ; tout litige relève des tribunaux compétents en Algérie.'],
];

export default function Terms() {
  document.title = 'الشروط والأحكام — Business Titans';
  const items = () => (lang() === 'fr' ? fr : ar);
  return (
    <div class="container" style={{ 'max-width': '820px', 'padding-block': '24px 48px' }}>
      <h1>{lang() === 'fr' ? 'Conditions générales' : 'الشروط والأحكام'}</h1>
      <p class="muted">{lang() === 'fr' ? 'Veuillez lire ces conditions avant d’utiliser la plateforme.' : 'يرجى قراءة هذه الشروط بعناية قبل استخدام المنصة.'}</p>
      <div class="info-acc" style={{ 'margin-top': '16px' }}>
        <For each={items()}>
          {([title, body]) => (
            <section class="info-sec terms-sec">
              <h3>{title}</h3>
              <p>{body}</p>
            </section>
          )}
        </For>
      </div>
      <p class="muted" style={{ 'margin-top': '20px', 'font-size': '14px' }}>
        {COMPANY.name} · RC {COMPANY.rc} · {COMPANY.address}
        <br />
        <a class="ltr" href={`tel:${COMPANY.phone.replace(/\s/g, '')}`}>{COMPANY.phone}</a> ·{' '}
        <a class="ltr" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
      </p>
    </div>
  );
}
