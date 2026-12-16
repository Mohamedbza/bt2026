import { Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import {
  catalogQuerySchema, courseInputSchema, courseUpdateSchema, paginationSchema, productInputSchema, productUpdateSchema,
} from '@bt/shared';
import type { CatalogQuery, Pagination } from '@bt/shared';
import type { z } from 'zod';
import { AdminId, AdminRoute, AdminWrite, Public, UserId, UserRoute } from '../common/auth.decorators';
import { ZBody, ZQuery } from '../common/zod.pipe';
import { CatalogService } from './catalog.service';

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Public() @Get('courses')
  courses(@ZQuery(catalogQuerySchema) q: CatalogQuery) {
    return this.catalog.listCourses(q);
  }
  @Public() @Get('courses/:id')
  course(@Param('id') id: string) {
    return this.catalog.getCourse(id);
  }
  @Public() @Get('products')
  products(@ZQuery(catalogQuerySchema) q: CatalogQuery) {
    return this.catalog.listProducts(q);
  }
  @Public() @Get('products/categories')
  categories() {
    return this.catalog.productCategories();
  }
  @Public() @Get('products/:id')
  product(@Param('id') id: string) {
    return this.catalog.getProduct(id);
  }

  @UserRoute() @Get('me/library')
  library(@UserId() userId: string, @ZQuery(paginationSchema) p: Pagination) {
    return this.catalog.library(userId, p);
  }
  @UserRoute() @Get('me/library/:courseId')
  libraryCourse(@UserId() userId: string, @Param('courseId') courseId: string) {
    return this.catalog.libraryCourse(userId, courseId);
  }
}

@Controller('admin')
export class AdminCatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @AdminRoute() @Get('courses')
  courses(@ZQuery(catalogQuerySchema) q: CatalogQuery) {
    return this.catalog.listCourses(q, true);
  }
  @AdminRoute() @Get('courses/:id')
  course(@Param('id') id: string) {
    return this.catalog.getCourse(id, true);
  }
  @AdminWrite() @Post('courses')
  createCourse(@AdminId() a: string, @ZBody(courseInputSchema) body: z.infer<typeof courseInputSchema>) {
    return this.catalog.createCourse(a, body);
  }
  @AdminWrite() @Patch('courses/:id')
  updateCourse(@AdminId() a: string, @Param('id') id: string, @ZBody(courseUpdateSchema) body: z.infer<typeof courseUpdateSchema>) {
    return this.catalog.updateCourse(a, id, body);
  }
  @AdminWrite() @Delete('courses/:id')
  deleteCourse(@AdminId() a: string, @Param('id') id: string) {
    return this.catalog.deleteCourse(a, id);
  }

  @AdminRoute() @Get('products')
  products(@ZQuery(catalogQuerySchema) q: CatalogQuery) {
    return this.catalog.listProducts(q, true);
  }
  @AdminRoute() @Get('products/:id')
  product(@Param('id') id: string) {
    return this.catalog.getProduct(id, true);
  }
  @AdminWrite() @Post('products')
  createProduct(@AdminId() a: string, @ZBody(productInputSchema) body: z.infer<typeof productInputSchema>) {
    return this.catalog.createProduct(a, body);
  }
  @AdminWrite() @Patch('products/:id')
  updateProduct(@AdminId() a: string, @Param('id') id: string, @ZBody(productUpdateSchema) body: z.infer<typeof productUpdateSchema>) {
    return this.catalog.updateProduct(a, id, body);
  }
  @AdminWrite() @Delete('products/:id')
  deleteProduct(@AdminId() a: string, @Param('id') id: string) {
    return this.catalog.deleteProduct(a, id);
  }
}
