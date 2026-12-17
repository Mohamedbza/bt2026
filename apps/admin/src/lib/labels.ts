import { ApiError } from './api';

export const ORDER_STATUS = { PENDING: 'بانتظار المراجعة', APPROVED: 'مقبول', REJECTED: 'مرفوض', CANCELLED: 'ألغاه العضو' } as const;
export const WITHDRAWAL_STATUS = { PENDING: 'طلب جديد', APPROVED: 'بانتظار التحويل', PAID: 'تم التحويل', REJECTED: 'مرفوض' } as const;
export const TRACK = { COURSE: 'دورة', PRODUCT: 'منتج' } as const;
export const TRACKS = { COURSE: 'الدورات', PRODUCT: 'المنتجات' } as const;
export const TIER = { FREE: 'مجاني', BRONZE: 'برونزي', SILVER: 'فضي', GOLD: 'ذهبي' } as const;
export const ROLE = { SUPER_ADMIN: 'مشرف عام', ADMIN: 'مشرف', VIEWER: 'اطلاع فقط' } as const;
export const LEDGER = {
  COMMISSION_DIRECT: 'عمولة مباشرة',
  COMMISSION_UPLINE: 'عمولة الشبكة',
  WITHDRAWAL_HOLD: 'طلب سحب',
  WITHDRAWAL_RELEASE: 'إرجاع سحب مرفوض',
  ADJUSTMENT: 'تعديل يدوي',
  MIGRATION_OPENING: 'رصيد من النظام القديم',
} as Record<string, string>;
export const SKIP_REASON = {
  ALREADY_OWNED: 'المشتري يملك هذه الدورة مسبقاً',
  DISABLED: 'الحساب موقوف',
  FREE_RANK: 'رتبة مجانية، لا يحق له الربح',
  NOT_ACTIVE: 'غير مفعّل على هذا المسار',
  NO_RATE: 'لا توجد نسبة لهذا المستوى',
} as const;
export const MEMBERSHIP_SOURCE = { ORDER: 'رسوم التفعيل', ADMIN: 'تفعيل يدوي', MIGRATION: 'من النظام القديم' } as Record<string, string>;

const ERRORS: Record<string, string> = {
  INVALID_CREDENTIALS: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
  OTP_REQUIRED: 'أدخل الرمز من تطبيق المصادقة.',
  INVALID_OTP: 'الرمز غير صحيح أو انتهت صلاحيته.',
  ACCOUNT_LOCKED: 'محاولات خاطئة كثيرة. انتظر قليلاً ثم أعد المحاولة.',
  SESSION_ENDED: 'انتهت الجلسة. سجّل الدخول من جديد.',
  WRONG_PASSWORD: 'كلمة المرور غير صحيحة.',
  OTP_ALREADY_ON: 'الدخول بخطوتين مفعّل مسبقاً.',
  ACTIVATION_FEE_UNPAID: 'العضو غير مفعّل على هذا المسار وهذا الطلب بلا رسوم تفعيل: وافق أولاً على الطلب الذي يحمل رسوم التفعيل.',
  RETRY: 'الخادم مشغول، أعد المحاولة.',
  CONFIRM_NOT_PAID: 'أكّد أن التحويل البنكي لم يُنفَّذ قبل رفض طلب موافَق عليه.',
  ALREADY_APPLIED: 'سُجّل هذا التعديل من قبل.',
  ALREADY_REVIEWED: 'عالج مشرف آخر هذا الطلب قبل قليل. تم تحديث القائمة.',
  OUT_OF_STOCK: 'الكمية المتوفرة في المخزون لا تكفي لهذا الطلب.',
  INSUFFICIENT_BALANCE: 'الرصيد لا يسمح بهذه العملية؛ لا يمكن أن يصبح الرصيد سالباً.',
  RANK_IN_USE: 'لا يمكن حذف رتبة يحملها أعضاء. انقلهم إلى رتبة أخرى أولاً.',
  BUILTIN_RANK: 'الرتب الأساسية لا تُحذف.',
  CYCLE: 'هذا الراعي من شبكة العضو نفسه، وسيُحدث حلقة في الشجرة.',
  INVALID_SPONSOR: 'رمز الراعي غير موجود.',
  PHONE_TAKEN: 'رقم الهاتف مستعمل في حساب آخر.',
  EMAIL_TAKEN: 'البريد الإلكتروني مستعمل في حساب آخر.',
  UPLOADS_DISABLED: 'رفع الملفات غير مفعّل على الخادم. ألصق رابط الصورة بدلاً من ذلك.',
  FILE_TOO_LARGE: 'الملف أكبر من 10 ميغابايت.',
  UPLOAD_FAILED: 'فشل رفع الملف. أعد المحاولة.',
  LAST_SUPER_ADMIN: 'يجب أن يبقى مشرف عام واحد على الأقل.',
  NOT_FOUND: 'العنصر غير موجود، ربما حُذف.',
  VALIDATION_ERROR: 'بعض الحقول غير صحيحة.',
  FORBIDDEN: 'صلاحياتك لا تسمح بهذه العملية.',
  INVALID_TRANSITION: 'حالة الطلب تغيّرت، لا يمكن تنفيذ هذه الخطوة الآن.',
  INVALID_UPLOAD: 'الرابط ليس من حساب الصور الخاص بالمنصة.',
  SELF_LOCKOUT: 'لا يمكنك إيقاف حسابك أو خفض صلاحياتك بنفسك.',
  REFERENCE_ERROR: 'العنصر مرتبط ببيانات أخرى ولا يمكن حذفه.',
  ACCOUNT_DISABLED: 'هذا الحساب موقوف.',
  HTTP_429: 'محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.',
};

export function errorText(e: unknown) {
  if (e instanceof ApiError) {
    const base = ERRORS[e.code] ?? (e.status === 403 ? ERRORS.FORBIDDEN : e.message);
    const fields = e.issues?.map((i) => `${i.path.join('.')}: ${i.message}`).join('، ');
    return fields ? `${base} (${fields})` : base!;
  }
  if (e instanceof TypeError) return 'تعذر الاتصال بالخادم. تحقق من الاتصال.';
  return 'حدث خطأ غير متوقع.';
}
