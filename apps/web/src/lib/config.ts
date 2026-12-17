/**
 * Company payment details shown on product/course pages and at checkout.
 * Source: the company's payment notice (businesstitans.pro/pdf/Business titans.pdf),
 * the same document the mobile app opens. Any VITE_PAY_* variable overrides a value.
 */
const v = (k: string, fallback: string) => ((import.meta.env[k] as string | undefined) ?? '').trim() || fallback;

/** Main account: bank transfer (virement) to the company's AGB account. */
export const BANK = {
  bank: v('VITE_PAY_BANK_NAME', 'Algeria Gulf Bank (AGB)'),
  holder: v('VITE_PAY_BANK_HOLDER', 'SARL BUSINESS TITANS'),
  bankCode: v('VITE_PAY_BANK_CODE', '032'),
  agency: v('VITE_PAY_BANK_AGENCY', '3804521120'),
  key: v('VITE_PAY_BANK_KEY', '05'),
  domiciliation: v('VITE_PAY_BANK_DOMICILIATION', 'Skikda'),
  rib: v('VITE_PAY_BANK_RIB', '03200101380452120855'),
};

/** Postal account, "in exceptional cases" per the notice (CCP transfer or BaridiMob). */
export const POSTAL = {
  holder: v('VITE_PAY_HOLDER', 'Boulfoul Tahar'),
  ccp: v('VITE_PAY_CCP', '6231359'),
  ccpKey: v('VITE_PAY_CCP_KEY', '66'),
  rip: v('VITE_PAY_RIP', '00799999000623135966'),
};

export const PAYMENT_NOTICE_URL = v('VITE_PAY_NOTICE_URL', 'https://businesstitans.pro/pdf/Business%20titans.pdf');

export const COMPANY = {
  name: 'SARL BUSINESS TITANS',
  rc: '21/00-0145101 B 24',
  address: 'Cité Messiouene, Projet 600 Logements Social Participatif, Bâtiment 38, Skikda',
  phone: v('VITE_CONTACT_PHONE', '+213 667 50 84 87'),
  email: v('VITE_CONTACT_EMAIL', 'businesstitans711@gmail.com'),
};

export const CONTACT = { phone: COMPANY.phone, whatsapp: v('VITE_CONTACT_WHATSAPP', '') };
