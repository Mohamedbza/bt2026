export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'VIEWER';
export type Tier = 'FREE' | 'BRONZE' | 'SILVER' | 'GOLD';
export type Track = 'COURSE' | 'PRODUCT';
export type OrderStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type WithdrawalStatus = 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export interface Admin {
  id: string;
  username: string;
  email: string;
  role: Role;
  active?: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  totpEnabled?: boolean;
  lockedUntil?: string | null;
}
export interface UserRef {
  id: string;
  username: string;
  phone?: string;
  rankCode?: string;
}
export interface Order {
  id: string;
  checkoutId: string;
  userId: string;
  user?: UserRef & { sponsorId?: string | null };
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
  shippingAddress: string | null;
  receiptUrl: string;
  status: OrderStatus;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}
export interface UplineMember {
  userId: string;
  username?: string;
  rankCode?: string;
  level: number;
  amount: number;
  rateBp: number;
  reason: null | 'ALREADY_OWNED' | 'DISABLED' | 'FREE_RANK' | 'NOT_ACTIVE' | 'NO_RATE';
}
export interface Preview {
  order: Order;
  rankChange: Tier | null;
  grantsMembership: boolean;
  warning: string | null;
  totalCommissions: number;
  upline: UplineMember[];
}
export interface Member {
  id: string;
  username: string;
  phone: string;
  email: string | null;
  status: 'ACTIVE' | 'DISABLED';
  rankCode: string;
  rankManual: boolean;
  sponsorId: string | null;
  sponsor: { id: string; username: string } | null;
  rank: { code: string; name: string; tier: Tier };
  shippingAddress: string | null;
  avatarUrl: string | null;
  balance: number;
  createdAt: string;
  _count?: { downline: number };
  memberships?: { track: Track; expiresAt: string }[];
}
export interface Earnings {
  balance: number;
  totalEarned: number;
  direct: number;
  upline: number;
  courses: { direct: number; upline: number };
  products: { direct: number; upline: number };
  adjustments: number;
  withdrawn: number;
}
export interface MemberDetail {
  profile: Member;
  network: { direct: number; total: number; active: number; depth: number };
  earnings: Earnings;
  membershipHistory: { id: string; track: Track; startsAt: string; expiresAt: string; source: string; note: string | null }[];
  orders: { status: OrderStatus; _count: number; _sum: { total: number | null } }[];
  withdrawals: { status: WithdrawalStatus; _count: number; _sum: { amount: number | null } }[];
}
export interface LedgerEntry {
  id: string;
  type: string;
  amount: number;
  level: number | null;
  rateBp: number | null;
  orderId: string | null;
  withdrawalId: string | null;
  sourceUserId: string | null;
  note: string | null;
  createdAt: string;
}
export interface NetworkNode {
  id: string;
  username: string;
  rankCode: string;
  directCount: number;
  courseActive: boolean;
  productActive: boolean;
  createdAt: string;
}
export interface Withdrawal {
  id: string;
  userId: string;
  user: UserRef;
  amount: number;
  fullName: string;
  ripNumber: string;
  ripKey: string;
  address: string;
  status: WithdrawalStatus;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  paidAt: string | null;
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
  contentUrl?: string;
  published: boolean;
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
  published: boolean;
}
export interface Rank {
  code: string;
  name: string;
  tier: Tier;
  sortOrder: number;
  builtIn: boolean;
  members: number;
}
export interface Dashboard {
  members: { total: number; new30d: number; activeCourse: number; activeProduct: number };
  pendingOrders: { track: Track; count: number; total: number }[];
  withdrawals: { pending: Kpi; approvedUnpaid: Kpi; paid: Kpi };
  revenue: { track: Track; orders: number; total: number; activationFees: number }[];
  commissionsPaid: number;
  monthly: { month: string; revenue: number; orders: number; commissions: number }[];
  topEarners30d: { id: string; username: string; earned: number }[];
}
export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  before: unknown;
  after: unknown;
  createdAt: string;
  admin: { username: string } | null;
}
export interface Kpi { count: number; amount: number }
