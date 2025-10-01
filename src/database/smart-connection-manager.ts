import { Injectable, Logger } from '@nestjs/common';
import { Connection, createConnection } from 'mongoose';
import {
  ConnectionMetricsCollector,
  ConnectionMetrics,
} from './connection-metrics';
import { UserSchema } from '../entities/user.entity';
import { ProductSchema } from '../entities/product.entity';
import { OrderSchema } from '../entities/order.entity';

export interface ConnectionConfig {
  maxPoolSize: number;
  minPoolSize: number;
  serverSelectionTimeoutMS: number;
  socketTimeoutMS: number;
  maxIdleTimeMS: number;
  heartbeatFrequencyMS: number;
}

export interface TenantConnectionInfo {
  connection: Connection;
  config: ConnectionConfig;
  lastUsed: Date;
  requestCount: number;
  isActive: boolean;
}

@Injectable()
export class SmartConnectionManager {
  private readonly logger = new Logger(SmartConnectionManager.name);
  private connections: Map<string, TenantConnectionInfo> = new Map();
  private readonly metricsCollector = new ConnectionMetricsCollector();

  // Configuration thresholds
  private readonly HIGH_TRAFFIC_THRESHOLD = 100;
  private readonly LOW_TRAFFIC_THRESHOLD = 10;
  private readonly INACTIVE_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes
  private readonly CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

  // Default configurations
  private readonly DEFAULT_CONFIG: ConnectionConfig = {
    maxPoolSize: 10,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    maxIdleTimeMS: 30000,
    heartbeatFrequencyMS: 10000,
  };

  private readonly HIGH_TRAFFIC_CONFIG: ConnectionConfig = {
    maxPoolSize: 50,
    minPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 60000,
    maxIdleTimeMS: 60000,
    heartbeatFrequencyMS: 5000,
  };

  private readonly LOW_TRAFFIC_CONFIG: ConnectionConfig = {
    maxPoolSize: 5,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 3000,
    socketTimeoutMS: 30000,
    maxIdleTimeMS: 15000,
    heartbeatFrequencyMS: 15000,
  };

  constructor() {
    // Start cleanup interval
    setInterval(() => this.performCleanup(), this.CLEANUP_INTERVAL_MS);
  }

  async getConnection(
    tenantId: string,
    databaseUrl: string
  ): Promise<Connection> {
    const existing = this.connections.get(tenantId);

    if (existing && existing.isActive) {
      existing.lastUsed = new Date();
      existing.requestCount++;
      this.metricsCollector.recordRequest(tenantId, 0); // Response time will be updated later
      return existing.connection;
    }

    // Create new connection with optimized config
    const config = this.getOptimalConfig(tenantId);
    const connection = await this.createOptimizedConnection(
      databaseUrl,
      config
    );

    const connectionInfo: TenantConnectionInfo = {
      connection,
      config,
      lastUsed: new Date(),
      requestCount: 1,
      isActive: true,
    };

    this.connections.set(tenantId, connectionInfo);
    this.metricsCollector.recordRequest(tenantId, 0);
    this.metricsCollector.updateConnectionCount(tenantId, 1);

    this.logger.log(
      `Created optimized connection for tenant: ${tenantId} with config: ${JSON.stringify(config)}`
    );
    return connection;
  }

  private async createOptimizedConnection(
    databaseUrl: string,
    config: ConnectionConfig
  ): Promise<Connection> {
    // Validate and fix database URL
    if (
      !databaseUrl.startsWith('mongodb://') &&
      !databaseUrl.startsWith('mongodb+srv://')
    ) {
      this.logger.warn(`Invalid database URL: ${databaseUrl}, using default`);
      databaseUrl = 'mongodb://localhost:27017/default_db';
    }

    const connection = await createConnection(databaseUrl, {
      maxPoolSize: config.maxPoolSize,
      minPoolSize: config.minPoolSize,
      serverSelectionTimeoutMS: config.serverSelectionTimeoutMS,
      socketTimeoutMS: config.socketTimeoutMS,
      maxIdleTimeMS: config.maxIdleTimeMS,
      heartbeatFrequencyMS: config.heartbeatFrequencyMS,
    });

    // Register schemas
    try {
      connection.model('User', UserSchema);
      connection.model('Product', ProductSchema);
      connection.model('Order', OrderSchema);
    } catch (error) {
      // Models already registered, ignore
    }

    return connection;
  }

  private getOptimalConfig(tenantId: string): ConnectionConfig {
    const metrics = this.metricsCollector.getMetrics(tenantId);

    if (!metrics) {
      return this.DEFAULT_CONFIG;
    }

    // High traffic tenant
    if (
      metrics.requestCount > this.HIGH_TRAFFIC_THRESHOLD ||
      metrics.averageResponseTime > 1000
    ) {
      return this.HIGH_TRAFFIC_CONFIG;
    }

    // Low traffic tenant
    if (metrics.requestCount < this.LOW_TRAFFIC_THRESHOLD) {
      return this.LOW_TRAFFIC_CONFIG;
    }

    return this.DEFAULT_CONFIG;
  }

  async optimizeConnection(tenantId: string): Promise<void> {
    const existing = this.connections.get(tenantId);
    if (!existing) return;

    const newConfig = this.getOptimalConfig(tenantId);

    // Only recreate if config changed significantly
    if (this.shouldRecreateConnection(existing.config, newConfig)) {
      this.logger.log(`Optimizing connection for tenant: ${tenantId}`);

      // Close old connection
      await this.closeConnection(tenantId);

      // Get new connection with optimized config
      const connectionInfo = this.connections.get(tenantId);
      if (connectionInfo) {
        const newConnection = await this.createOptimizedConnection(
          connectionInfo.connection.host + ':' + connectionInfo.connection.port,
          newConfig
        );

        connectionInfo.connection = newConnection;
        connectionInfo.config = newConfig;
        connectionInfo.isActive = true;
      }
    }
  }

  private shouldRecreateConnection(
    oldConfig: ConnectionConfig,
    newConfig: ConnectionConfig
  ): boolean {
    return (
      oldConfig.maxPoolSize !== newConfig.maxPoolSize ||
      oldConfig.minPoolSize !== newConfig.minPoolSize ||
      Math.abs(oldConfig.maxIdleTimeMS - newConfig.maxIdleTimeMS) > 10000
    );
  }

  async closeConnection(tenantId: string): Promise<void> {
    const connectionInfo = this.connections.get(tenantId);
    if (connectionInfo && connectionInfo.isActive) {
      await connectionInfo.connection.close();
      connectionInfo.isActive = false;
      this.metricsCollector.updateConnectionCount(tenantId, 0);
      this.logger.log(`Closed connection for tenant: ${tenantId}`);
    }
  }

  async closeAllConnections(): Promise<void> {
    const promises = Array.from(this.connections.keys()).map((tenantId) =>
      this.closeConnection(tenantId)
    );
    await Promise.all(promises);
  }

  private async performCleanup(): Promise<void> {
    const inactiveTenants = this.metricsCollector.getInactiveTenants(
      this.INACTIVE_THRESHOLD_MS
    );

    for (const tenant of inactiveTenants) {
      await this.closeConnection(tenant.tenantId);
      this.logger.log(
        `Cleaned up inactive connection for tenant: ${tenant.tenantId}`
      );
    }

    // Cleanup metrics
    this.metricsCollector.cleanup();
  }

  getActiveConnections(): string[] {
    return Array.from(this.connections.keys()).filter((tenantId) => {
      const connectionInfo = this.connections.get(tenantId);
      return connectionInfo && connectionInfo.isActive;
    });
  }

  getConnectionStats(): {
    totalConnections: number;
    activeConnections: number;
    highTrafficTenants: number;
    lowTrafficTenants: number;
    inactiveTenants: number;
  } {
    const allMetrics = this.metricsCollector.getAllMetrics();
    const highTraffic = this.metricsCollector.getHighTrafficTenants(
      this.HIGH_TRAFFIC_THRESHOLD
    );
    const lowTraffic = this.metricsCollector.getLowTrafficTenants(
      this.LOW_TRAFFIC_THRESHOLD
    );
    const inactive = this.metricsCollector.getInactiveTenants(
      this.INACTIVE_THRESHOLD_MS
    );

    return {
      totalConnections: this.connections.size,
      activeConnections: Array.from(this.connections.values()).filter(
        (c) => c.isActive
      ).length,
      highTrafficTenants: highTraffic.length,
      lowTrafficTenants: lowTraffic.length,
      inactiveTenants: inactive.length,
    };
  }

  getTenantMetrics(tenantId: string): ConnectionMetrics | undefined {
    return this.metricsCollector.getMetrics(tenantId);
  }

  getAllTenantMetrics(): ConnectionMetrics[] {
    return this.metricsCollector.getAllMetrics();
  }

  recordResponseTime(
    tenantId: string,
    responseTime: number,
    hasError: boolean = false
  ): void {
    this.metricsCollector.recordRequest(tenantId, responseTime, hasError);
  }

  async optimizeAllConnections(): Promise<void> {
    const promises = Array.from(this.connections.keys()).map((tenantId) =>
      this.optimizeConnection(tenantId)
    );
    await Promise.all(promises);
  }
}
