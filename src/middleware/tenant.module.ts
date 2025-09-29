import { Module } from '@nestjs/common';
import { TenantMiddleware } from './tenant.middleware';
import { RedisModule } from '../redis/redis.module';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [RedisModule, DatabaseModule],
  providers: [TenantMiddleware],
  exports: [TenantMiddleware],
})
export class TenantMiddlewareModule {}
