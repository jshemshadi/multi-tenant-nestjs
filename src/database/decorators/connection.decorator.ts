import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Connection } from 'mongoose';

export const TenantConnection = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): Connection => {
    const request = ctx.switchToHttp().getRequest();
    return (request as any).connection;
  }
);
