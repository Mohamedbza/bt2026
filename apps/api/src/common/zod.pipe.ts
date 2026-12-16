import { ArgumentMetadata, BadRequestException, Body, PipeTransform, Query } from '@nestjs/common';
import { ZodType } from 'zod';

export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}
  transform(value: unknown, _meta: ArgumentMetadata) {
    const r = this.schema.safeParse(value ?? {});
    if (!r.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        issues: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return r.data;
  }
}

/** @ZBody(schema) — validated, typed body. */
export const ZBody = (schema: ZodType) => Body(new ZodPipe(schema));
/** @ZQuery(schema) — validated, typed query string. */
export const ZQuery = (schema: ZodType) => Query(new ZodPipe(schema));
