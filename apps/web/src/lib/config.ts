/**
 * Payment details shown at checkout. Set them in apps/web/.env (VITE_PAY_*), never hard-code real numbers here.
 * Empty values hide the block and show "contact us" instead.
 */
const v = (k: string) => ((import.meta.env[k] as string | undefined) ?? '').trim();
export const PAYMENT = {
  holder: v('VITE_PAY_HOLDER'),
  ccp: v('VITE_PAY_CCP'),
  ccpKey: v('VITE_PAY_CCP_KEY'),
  baridimobRip: v('VITE_PAY_RIP'),
};
export const hasPayment = () => !!(PAYMENT.ccp || PAYMENT.baridimobRip);
export const CONTACT = { phone: v('VITE_CONTACT_PHONE'), whatsapp: v('VITE_CONTACT_WHATSAPP') };
