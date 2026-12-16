export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  author: string;
  price: number;
  imageUrl: string;
  rating: number;
  episodes: number;
  totalHours: number;
  category: string | null;
  createdAt: string;
}
export interface LibraryCourse extends Course {
  contentUrl: string;
  purchasedAt: string;
}

export interface Product {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  price: number;
  images: string[];
  colors: string[];
  sizes: string[];
  shoeSizes: string[];
  rating: number;
  stock: number | null;
  createdAt: string;
}

export type Track = 'COURSE' | 'PRODUCT';
export interface Membership {
  active: boolean;
  expiresAt: string | null;
}
export interface Me {
  id: string;
  username: string;
  phone: string;
  email: string | null;
  status: 'ACTIVE' | 'DISABLED';
  rankCode: string;
  sponsorId: string | null;
  shippingAddress: string | null;
  avatarUrl: string | null;
  balance: number;
  createdAt: string;
  rank: { code: string; name: string; tier: string } | null;
  sponsor: { id: string; username: string } | null;
  memberships: Record<Track, Membership>;
}

export interface Earnings {
  balance: number;
  totalEarned: number;
  direct: number;
  upline: number;
  adjustments: number;
  withdrawn: number;
}

export interface LedgerEntry {
  id: string;
  type: 'COMMISSION_DIRECT' | 'COMMISSION_UPLINE' | 'WITHDRAWAL_HOLD' | 'WITHDRAWAL_RELEASE' | 'ADJUSTMENT' | 'MIGRATION_OPENING';
  amount: number;
  level: number | null;
  note: string | null;
  createdAt: string;
  order: { track: Track; itemTitle: string } | null;
}

export type OrderStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export interface Order {
  id: string;
  checkoutId: string;
  track: Track;
  courseId: string | null;
  productId: string | null;
  itemTitle: string;
  quantity: number;
  unitPrice: number;
  activationFee: number;
  total: number;
  color: string | null;
  size: string | null;
  shoeSize: string | null;
  status: OrderStatus;
  rejectReason: string | null;
  createdAt: string;
  course: { imageUrl: string } | null;
  product: { images: string[]; code: string } | null;
}

export interface QuoteLine {
  track: Track;
  itemId: string;
  title: string;
  quantity: number;
  unitPrice: number;
  activationFee: number;
  lineTotal: number;
  color?: string;
  size?: string;
  shoeSize?: string;
}
export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  activationFees: number;
  total: number;
  membership: Record<Track, Membership>;
}

export interface NetworkNode {
  id: string;
  username: string;
  rankCode: string;
  createdAt: string;
  directCount: number;
  courseActive: boolean;
  productActive: boolean;
}

export interface Withdrawal {
  id: string;
  amount: number;
  fullName: string;
  status: 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED';
  rejectReason: string | null;
  createdAt: string;
  ripNumberMasked: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}
