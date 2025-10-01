import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { RedisService } from '../redis/redis.service';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TenantMiddleware.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly databaseService: DatabaseService
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    // First try to get tenant ID from header
    const tenantId = req.get('x-tenant-id');

    // Fallback to domain-based detection
    const host = req.get('host');
    const domain = host?.split(':')[0]; // Remove port if exists

    if (!tenantId && !domain) {
      return res
        .status(400)
        .json({ error: 'Tenant ID or domain not found in request' });
    }

    try {
      let tenantConfig: string | null = null;
      let tenantKey: string;

      if (tenantId) {
        // Use tenant ID from header
        tenantKey = `tenant:id:${tenantId}`;
        tenantConfig = await this.redisService.get(tenantKey);
      } else {
        // Use domain-based lookup
        tenantKey = `tenant:domain:${domain}`;
        tenantConfig = await this.redisService.get(tenantKey);
      }

      if (!tenantConfig) {
        // If not in cache, create default configuration
        const defaultConfig = {
          id: tenantId || 'default',
          domain: domain || 'localhost',
          databaseUrl:
            process.env.DEFAULT_DATABASE_URL ||
            'mongodb://localhost:27017/default_db',
          settings: {},
        };

        tenantConfig = JSON.stringify(defaultConfig);

        // Cache for 1 hour
        await this.redisService.set(tenantKey, tenantConfig, 3600);

        // Also cache by domain if we have both
        if (tenantId && domain) {
          await this.redisService.set(
            `tenant:domain:${domain}`,
            tenantConfig,
            3600
          );
        }
      } else {
        // Clean up invalid cached data
        try {
          JSON.parse(tenantConfig);
        } catch (error) {
          this.logger.warn('Invalid cached tenant config, recreating...');

          const defaultConfig = {
            id: tenantId || 'default',
            domain: domain || 'localhost',
            databaseUrl:
              process.env.DEFAULT_DATABASE_URL ||
              'mongodb://localhost:27017/default_db',
            settings: {},
          };

          tenantConfig = JSON.stringify(defaultConfig);

          // Update cache with valid data
          await this.redisService.set(tenantKey, tenantConfig, 3600);

          if (tenantId && domain) {
            await this.redisService.set(
              `tenant:domain:${domain}`,
              tenantConfig,
              3600
            );
          }
        }
      }

      let tenant;
      try {
        tenant = JSON.parse(tenantConfig);
      } catch (error) {
        this.logger.error('Failed to parse tenant config:', error);
        this.logger.error('Tenant config value:', tenantConfig);

        // Create a fallback tenant config
        tenant = {
          id: tenantId || 'default',
          domain: domain || 'localhost',
          databaseUrl:
            process.env.DEFAULT_DATABASE_URL ||
            'mongodb://localhost:27017/default_db',
          settings: {},
        };
      }

      // Get or create database connection for this tenant
      const connection = await this.databaseService.getConnection(
        tenant.id,
        tenant.databaseUrl
      );

      // Attach tenant info and database connection to request
      (req as any).tenant = tenant;
      (req as any).connection = connection;

      next();
    } catch (error) {
      console.error('Tenant middleware error:', error);
      return res.status(500).json({ error: 'Failed to resolve tenant' });
    }
  }
}
