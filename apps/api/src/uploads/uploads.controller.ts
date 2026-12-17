import { Controller, ForbiddenException, Post } from '@nestjs/common';
import { uploadSignSchema } from '@bt/shared';
import type { z } from 'zod';
import { AdminRoute, Principal, UserRoute, AuthPrincipal } from '../common/auth.decorators';
import { ZBody } from '../common/zod.pipe';
import { UploadsService } from './uploads.service';

@Controller()
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @UserRoute() @Post('uploads/sign')
  signUser(@ZBody(uploadSignSchema) b: z.infer<typeof uploadSignSchema>, @Principal() p: AuthPrincipal) {
    if (b.purpose !== 'receipt' && b.purpose !== 'avatar') throw new ForbiddenException();
    return this.uploads.sign(b.purpose, b.contentType, b.size, p.id);
  }

  @AdminRoute('SUPER_ADMIN', 'ADMIN') @Post('admin/uploads/sign')
  signAdmin(@ZBody(uploadSignSchema) b: z.infer<typeof uploadSignSchema>, @Principal() _p: AuthPrincipal) {
    return this.uploads.sign(b.purpose, b.contentType, b.size);
  }
}
