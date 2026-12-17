import { Injectable, NotFoundException } from '@nestjs/common';
import type { CatalogQuery, Pagination } from '@bt/shared';
import { courseInputSchema, courseUpdateSchema, productInputSchema, productUpdateSchema } from '@bt/shared';
import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import { page, skipTake } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';

/** Public course fields — contentUrl is deliberately excluded. */
const COURSE_PUBLIC = {
  id: true, title: true, description: true, author: true, price: true, imageUrl: true, rating: true,
  episodes: true, totalHours: true, category: true, createdAt: true,
} satisfies Prisma.CourseSelect;

const PRODUCT_PUBLIC = {
  id: true, code: true, title: true, description: true, category: true, price: true, images: true, colors: true,
  sizes: true, shoeSizes: true, rating: true, stock: true, createdAt: true,
} satisfies Prisma.ProductSelect;

function orderBy(sort: CatalogQuery['sort']) {
  switch (sort) {
    // id last: rows with equal values (e.g. migrated rows sharing one date) keep a stable order across pages.
    case 'price_asc': return [{ price: 'asc' as const }, { createdAt: 'desc' as const }, { id: 'asc' as const }];
    case 'price_desc': return [{ price: 'desc' as const }, { createdAt: 'desc' as const }, { id: 'asc' as const }];
    case 'rating': return [{ rating: 'desc' as const }, { createdAt: 'desc' as const }, { id: 'asc' as const }];
    default: return [{ createdAt: 'desc' as const }, { id: 'asc' as const }];
  }
}

function priceFilter(q: CatalogQuery) {
  if (q.minPrice === undefined && q.maxPrice === undefined) return {};
  return { price: { ...(q.minPrice !== undefined ? { gte: q.minPrice } : {}), ...(q.maxPrice !== undefined ? { lte: q.maxPrice } : {}) } };
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly uploads: UploadsService,
  ) {}

  // ---------- courses ----------
  async listCourses(q: CatalogQuery, admin = false) {
    const where: Prisma.CourseWhereInput = {
      ...(admin ? {} : { published: true }),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { author: { contains: q.q, mode: 'insensitive' } }] } : {}),
      ...(q.category ? { category: q.category } : {}),
      ...priceFilter(q),
    };
    const [items, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        orderBy: orderBy(q.sort),
        ...skipTake(q),
        select: admin ? { ...COURSE_PUBLIC, contentUrl: true, published: true, _count: { select: { orders: { where: { status: 'APPROVED' } } } } } : COURSE_PUBLIC,
      }),
      this.prisma.course.count({ where }),
    ]);
    return page(items, total, q);
  }

  async getCourse(id: string, admin = false) {
    const c = await this.prisma.course.findFirst({
      where: { id, ...(admin ? {} : { published: true }) },
      select: admin ? { ...COURSE_PUBLIC, contentUrl: true, published: true, legacyId: true } : COURSE_PUBLIC,
    });
    if (!c) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Course not found' });
    return c;
  }

  createCourse(adminId: string, data: z.infer<typeof courseInputSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const c = await tx.course.create({ data });
      await this.audit.log(tx, { adminId, action: 'course.create', entity: 'Course', entityId: c.id, after: c });
      return c;
    });
  }

  updateCourse(adminId: string, id: string, data: z.infer<typeof courseUpdateSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.course.findUniqueOrThrow({ where: { id } });
      const after = await tx.course.update({ where: { id }, data });
      await this.audit.log(tx, { adminId, action: 'course.update', entity: 'Course', entityId: id, before, after });
      return after;
    });
  }

  /** Courses with orders are unpublished (history must keep pointing at them); others are deleted. */
  deleteCourse(adminId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.course.findUniqueOrThrow({ where: { id } });
      const used = await tx.order.count({ where: { courseId: id } });
      if (used) await tx.course.update({ where: { id }, data: { published: false } });
      else await tx.course.delete({ where: { id } });
      await this.audit.log(tx, { adminId, action: used ? 'course.unpublish' : 'course.delete', entity: 'Course', entityId: id, before });
      return { deleted: !used, unpublished: !!used };
    });
  }

  // ---------- products ----------
  async listProducts(q: CatalogQuery, admin = false) {
    const where: Prisma.ProductWhereInput = {
      ...(admin ? {} : { published: true }),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { code: q.q.toLowerCase() }] } : {}),
      ...(q.category ? { category: q.category } : {}),
      ...priceFilter(q),
    };
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: orderBy(q.sort),
        ...skipTake(q),
        select: admin ? { ...PRODUCT_PUBLIC, published: true, _count: { select: { orders: { where: { status: 'APPROVED' } } } } } : PRODUCT_PUBLIC,
      }),
      this.prisma.product.count({ where }),
    ]);
    return page(items, total, q);
  }

  async productCategories() {
    const rows = await this.prisma.product.groupBy({ by: ['category'], where: { published: true }, _count: true, orderBy: { category: 'asc' } });
    return rows.map((r) => ({ category: r.category, count: r._count }));
  }

  async getProduct(idOrCode: string, admin = false) {
    const p = await this.prisma.product.findFirst({
      where: { OR: [{ id: idOrCode }, { code: idOrCode.toLowerCase() }], ...(admin ? {} : { published: true }) },
      select: admin ? { ...PRODUCT_PUBLIC, published: true, legacyId: true } : PRODUCT_PUBLIC,
    });
    if (!p) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Product not found' });
    return p;
  }

  createProduct(adminId: string, data: z.infer<typeof productInputSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('product_code_seq') AS n`;
      const n = row!.n;
      const p = await tx.product.create({ data: { ...data, code: `p${n}` } });
      await this.audit.log(tx, { adminId, action: 'product.create', entity: 'Product', entityId: p.id, after: p });
      return p;
    });
  }

  updateProduct(adminId: string, id: string, data: z.infer<typeof productUpdateSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.product.findUniqueOrThrow({ where: { id } });
      const after = await tx.product.update({ where: { id }, data });
      await this.audit.log(tx, { adminId, action: 'product.update', entity: 'Product', entityId: id, before, after });
      return after;
    });
  }

  deleteProduct(adminId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.product.findUniqueOrThrow({ where: { id } });
      const used = await tx.order.count({ where: { productId: id } });
      if (used) await tx.product.update({ where: { id }, data: { published: false } });
      else await tx.product.delete({ where: { id } });
      await this.audit.log(tx, { adminId, action: used ? 'product.unpublish' : 'product.delete', entity: 'Product', entityId: id, before });
      return { deleted: !used, unpublished: !!used };
    });
  }

  // ---------- library (owned courses) ----------
  async library(userId: string, p: Pagination) {
    const where = { userId, track: 'COURSE' as const, status: 'APPROVED' as const, courseId: { not: null } };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { reviewedAt: 'desc' },
        ...skipTake(p),
        select: { reviewedAt: true, course: { select: { ...COURSE_PUBLIC, contentUrl: true } } },
      }),
      this.prisma.order.count({ where }),
    ]);
    return page(rows.map((r) => ({ ...r.course, purchasedAt: r.reviewedAt })), total, p);
  }

  async libraryCourse(userId: string, courseId: string) {
    const o = await this.prisma.order.findFirst({
      where: { userId, courseId, status: 'APPROVED' },
      select: { course: { select: { ...COURSE_PUBLIC, contentUrl: true } } },
    });
    if (!o?.course) throw new NotFoundException({ code: 'NOT_OWNED', message: 'You do not own this course' });
    // R2-hosted courses: the video list with signed links (valid 6 h). Legacy external links: null.
    const videos = await this.uploads.courseVideos(o.course.contentUrl);
    return { ...o.course, videos };
  }
}
