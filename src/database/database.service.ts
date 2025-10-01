import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { Connection } from 'mongoose';
import { SmartConnectionManager } from './smart-connection-manager';
import { ConnectionLifecycleManager } from './connection-lifecycle-manager';
import { ConnectionCache } from './connection-cache';
import { AutoCleanupManager } from './auto-cleanup-manager';
import { ConnectionPoolOptimizer } from './connection-pool-optimizer';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(
    private readonly smartConnectionManager: SmartConnectionManager,
    private readonly lifecycleManager: ConnectionLifecycleManager,
    private readonly connectionCache: ConnectionCache,
    private readonly cleanupManager: AutoCleanupManager,
    private readonly poolOptimizer: ConnectionPoolOptimizer
  ) {
    // Set up auto cleanup callback
    this.cleanupManager.setCleanupCallback(() => this.performCleanup());
  }

  async getConnection(
    tenantId: string,
    databaseUrl: string
  ): Promise<Connection> {
    const startTime = Date.now();

    try {
      // Check cache first
      const cached = await this.connectionCache.get(tenantId, databaseUrl);
      if (cached) {
        this.lifecycleManager.updateActivity(tenantId);
        this.smartConnectionManager.recordResponseTime(
          tenantId,
          Date.now() - startTime
        );
        return cached.connection;
      }

      // Get connection from smart manager
      const connection = await this.smartConnectionManager.getConnection(
        tenantId,
        databaseUrl
      );

      // Initialize lifecycle if not exists
      if (!this.lifecycleManager.getLifecycleState(tenantId)) {
        this.lifecycleManager.initializeTenant(tenantId, {
          maxPoolSize: 10,
          minPoolSize: 2,
        });
      }

      // Update activity
      this.lifecycleManager.updateActivity(tenantId);

      // Cache the connection
      const metrics = this.smartConnectionManager.getTenantMetrics(tenantId);
      await this.connectionCache.set(
        tenantId,
        databaseUrl,
        connection,
        metrics
      );

      // Record response time
      this.smartConnectionManager.recordResponseTime(
        tenantId,
        Date.now() - startTime
      );

      this.logger.log(`Smart connection created for tenant: ${tenantId}`);
      return connection;
    } catch (error) {
      this.smartConnectionManager.recordResponseTime(
        tenantId,
        Date.now() - startTime,
        true
      );
      this.logger.error(
        `Failed to get connection for tenant: ${tenantId}`,
        error
      );
      throw error;
    }
  }

  async closeConnection(tenantId: string): Promise<void> {
    try {
      // Mark as closing in lifecycle
      this.lifecycleManager.markAsClosing(tenantId);

      // Remove from cache
      await this.connectionCache.remove(tenantId);

      // Close in smart manager
      await this.smartConnectionManager.closeConnection(tenantId);

      // Mark as closed in lifecycle
      this.lifecycleManager.markAsClosed(tenantId);

      this.logger.log(`Smart connection closed for tenant: ${tenantId}`);
    } catch (error) {
      this.logger.error(
        `Failed to close connection for tenant: ${tenantId}`,
        error
      );
      throw error;
    }
  }

  async closeAllConnections(): Promise<void> {
    try {
      await this.smartConnectionManager.closeAllConnections();
      await this.connectionCache.clear();
      this.logger.log('All smart connections closed');
    } catch (error) {
      this.logger.error('Failed to close all connections', error);
      throw error;
    }
  }

  getActiveConnections(): string[] {
    return this.smartConnectionManager.getActiveConnections();
  }

  // Smart management methods
  async optimizeConnections(): Promise<void> {
    try {
      const tenantsNeedingOptimization =
        this.lifecycleManager.getTenantsNeedingOptimization();

      for (const tenantId of tenantsNeedingOptimization) {
        const metrics = this.smartConnectionManager.getTenantMetrics(tenantId);
        const lifecycle = this.lifecycleManager.getLifecycleState(tenantId);

        if (metrics && lifecycle) {
          // Get optimization recommendation
          const optimization =
            this.poolOptimizer.optimizePoolForTenant(metrics);

          // Record optimization
          this.lifecycleManager.recordOptimization(tenantId, optimization);

          // Apply optimization
          await this.smartConnectionManager.optimizeConnection(tenantId);
        }
      }

      this.logger.log(
        `Optimized connections for ${tenantsNeedingOptimization.length} tenants`
      );
    } catch (error) {
      this.logger.error('Failed to optimize connections', error);
    }
  }

  async performCleanup(): Promise<void> {
    try {
      const tenantsToClose = this.lifecycleManager.getTenantsToClose();

      for (const tenantId of tenantsToClose) {
        const metrics = this.smartConnectionManager.getTenantMetrics(tenantId);
        const lifecycle = this.lifecycleManager.getLifecycleState(tenantId);

        if (metrics && lifecycle) {
          // Evaluate cleanup rules
          const cleanupResults = await this.cleanupManager.evaluateCleanupRules(
            tenantId,
            metrics,
            lifecycle
          );

          // If cleanup rules suggest closing, close the connection
          if (cleanupResults.length > 0) {
            await this.closeConnection(tenantId);
          }
        }
      }

      this.logger.log(`Performed cleanup for ${tenantsToClose.length} tenants`);
    } catch (error) {
      this.logger.error('Failed to perform cleanup', error);
    }
  }

  getConnectionStats() {
    return {
      smartManager: this.smartConnectionManager.getConnectionStats(),
      lifecycle: this.lifecycleManager.getLifecycleSummary(),
      cache: this.connectionCache.getStats(),
      cleanup: this.cleanupManager.getCleanupStats(),
    };
  }

  getTenantMetrics(tenantId: string) {
    return {
      smartManager: this.smartConnectionManager.getTenantMetrics(tenantId),
      lifecycle: this.lifecycleManager.getLifecycleState(tenantId),
      cache: this.connectionCache.getCacheInfo(tenantId),
      cleanup: this.cleanupManager.getCleanupHistory(tenantId),
    };
  }

  generateMonitoringReport() {
    const tenantMetrics = this.smartConnectionManager.getAllTenantMetrics();
    const lifecycleStates = this.lifecycleManager.getAllLifecycleStates();
    const cacheStats = this.connectionCache.getStats();
    const cleanupResults = this.cleanupManager.getCleanupHistory();

    return {
      timestamp: new Date(),
      summary: {
        totalTenants: tenantMetrics.length,
        activeConnections: tenantMetrics.reduce(
          (sum, m) => sum + m.activeConnections,
          0
        ),
        totalRequests: tenantMetrics.reduce(
          (sum, m) => sum + m.totalRequests,
          0
        ),
        averageResponseTime:
          tenantMetrics.length > 0
            ? tenantMetrics.reduce((sum, m) => sum + m.averageResponseTime, 0) /
              tenantMetrics.length
            : 0,
        errorRate:
          tenantMetrics.reduce((sum, m) => sum + m.errorCount, 0) /
          Math.max(
            tenantMetrics.reduce((sum, m) => sum + m.totalRequests, 0),
            1
          ),
        cacheHitRate: cacheStats.cacheHitRate,
        memoryUsage: cacheStats.memoryUsage,
      },
      tenantMetrics,
      lifecycleStates,
      cacheStats,
      cleanupResults,
    };
  }

  async onModuleDestroy() {
    await this.closeAllConnections();
  }
}
