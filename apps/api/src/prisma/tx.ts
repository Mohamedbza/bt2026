import type { Prisma } from '@prisma/client';
/** Interactive-transaction client. Every money-moving function takes one of these. */
export type Tx = Prisma.TransactionClient;
