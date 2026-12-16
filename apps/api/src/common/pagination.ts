import type { Pagination } from '@bt/shared';

export const skipTake = (p: Pagination) => ({ skip: (p.page - 1) * p.pageSize, take: p.pageSize });

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}
export const page = <T>(items: T[], total: number, p: Pagination): Page<T> => ({ items, total, page: p.page, pageSize: p.pageSize });
