import { Injectable, Logger } from '@nestjs/common';
import { Connection } from 'mongoose';
import { ConnectionMetrics } from './connection-metrics';

export interface CachedConnection {
  connection: Connection;
  tenantId: string;
  databaseUrl: string;
  createdAt: Date;
  lastAccessed: Date;
  accessCount: number;
  priority: number; // Higher priority = more likely to be kept in cache
  ttl: number; // Time to live in milliseconds
}

export interface CacheStats {
  totalConnections: number;
  activeConnections: number;
  cacheHitRate: number;
  averageAccessTime: number;
  memoryUsage: number;
  evictedConnections: number;
}

@Injectable()
export class ConnectionCache {
  private readonly logger = new Logger(ConnectionCache.name);
  private cache: Map<string, CachedConnection> = new Map();
  private readonly maxCacheSize: number;
  private readonly defaultTTL: number;
  private readonly cleanupInterval: number;

  // Cache statistics
  private cacheHits = 0;
  private cacheMisses = 0;
  private evictedConnections = 0;
  private totalAccessTime = 0;
  private totalAccesses = 0;

  constructor() {
    this.maxCacheSize = 100;
    this.defaultTTL = 30 * 60 * 1000; // 30 minutes
    this.cleanupInterval = 5 * 60 * 1000; // 5 minutes

    // Start cleanup interval
    setInterval(() => this.performCleanup(), this.cleanupInterval);
  }

  async get(
    tenantId: string,
    databaseUrl: string
  ): Promise<CachedConnection | null> {
    const startTime = Date.now();

    const cached = this.cache.get(tenantId);

    if (cached && this.isValid(cached)) {
      // Cache hit
      cached.lastAccessed = new Date();
      cached.accessCount++;
      this.cacheHits++;
      this.totalAccessTime += Date.now() - startTime;
      this.totalAccesses++;

      this.logger.debug(`Cache hit for tenant: ${tenantId}`);
      return cached;
    }

    // Cache miss
    this.cacheMisses++;
    this.totalAccessTime += Date.now() - startTime;
    this.totalAccesses++;

    this.logger.debug(`Cache miss for tenant: ${tenantId}`);
    return null;
  }

  async set(
    tenantId: string,
    databaseUrl: string,
    connection: Connection,
    metrics?: ConnectionMetrics
  ): Promise<void> {
    const priority = this.calculatePriority(metrics);
    const ttl = this.calculateTTL(metrics);

    const cachedConnection: CachedConnection = {
      connection,
      tenantId,
      databaseUrl,
      createdAt: new Date(),
      lastAccessed: new Date(),
      accessCount: 1,
      priority,
      ttl,
    };

    // Check if cache is full
    if (this.cache.size >= this.maxCacheSize) {
      await this.evictLeastValuable();
    }

    this.cache.set(tenantId, cachedConnection);
    this.logger.debug(
      `Cached connection for tenant: ${tenantId} with priority: ${priority}`
    );
  }

  private calculatePriority(metrics?: ConnectionMetrics): number {
    if (!metrics) {
      return 1; // Default priority
    }

    let priority = 1;

    // Higher request count = higher priority
    if (metrics.requestCount > 100) priority += 2;
    else if (metrics.requestCount > 50) priority += 1;

    // Lower response time = higher priority
    if (metrics.averageResponseTime < 100) priority += 2;
    else if (metrics.averageResponseTime < 500) priority += 1;

    // Lower error rate = higher priority
    const errorRate = metrics.errorCount / Math.max(metrics.totalRequests, 1);
    if (errorRate < 0.01) priority += 2;
    else if (errorRate < 0.05) priority += 1;

    // Recent activity = higher priority
    const timeSinceLastActivity = Date.now() - metrics.lastActivity.getTime();
    if (timeSinceLastActivity < 5 * 60 * 1000) priority += 1; // 5 minutes

    return Math.min(priority, 10); // Cap at 10
  }

  private calculateTTL(metrics?: ConnectionMetrics): number {
    if (!metrics) {
      return this.defaultTTL;
    }

    let ttl = this.defaultTTL;

    // High-traffic tenants get longer TTL
    if (metrics.requestCount > 100) {
      ttl *= 2; // 1 hour
    } else if (metrics.requestCount > 50) {
      ttl *= 1.5; // 45 minutes
    }

    // Low-traffic tenants get shorter TTL
    if (metrics.requestCount < 10) {
      ttl *= 0.5; // 15 minutes
    }

    return ttl;
  }

  private isValid(cached: CachedConnection): boolean {
    const now = Date.now();
    const age = now - cached.createdAt.getTime();
    const timeSinceLastAccess = now - cached.lastAccessed.getTime();

    // Check TTL
    if (age > cached.ttl) {
      return false;
    }

    // Check if connection is still active
    if (!cached.connection.readyState || cached.connection.readyState !== 1) {
      return false;
    }

    return true;
  }

  private async evictLeastValuable(): Promise<void> {
    let leastValuable: CachedConnection | null = null;
    let leastValuableKey: string | null = null;
    let lowestScore = Infinity;

    for (const [key, cached] of this.cache.entries()) {
      const score = this.calculateEvictionScore(cached);
      if (score < lowestScore) {
        lowestScore = score;
        leastValuable = cached;
        leastValuableKey = key;
      }
    }

    if (leastValuable && leastValuableKey) {
      await this.evict(leastValuableKey, leastValuable);
    }
  }

  private calculateEvictionScore(cached: CachedConnection): number {
    const now = Date.now();
    const age = now - cached.createdAt.getTime();
    const timeSinceLastAccess = now - cached.lastAccessed.getTime();

    // Lower score = more likely to be evicted
    let score = 0;

    // Priority factor (higher priority = lower score)
    score -= cached.priority * 10;

    // Access count factor (more accesses = lower score)
    score -= cached.accessCount * 2;

    // Age factor (older = higher score, more likely to be evicted)
    score += age / (1000 * 60 * 5); // 5 minutes = 1 point

    // Time since last access factor
    score += timeSinceLastAccess / (1000 * 60 * 2); // 2 minutes = 1 point

    return score;
  }

  private async evict(key: string, cached: CachedConnection): Promise<void> {
    try {
      await cached.connection.close();
      this.cache.delete(key);
      this.evictedConnections++;
      this.logger.debug(`Evicted connection for tenant: ${key}`);
    } catch (error) {
      this.logger.error(`Error evicting connection for tenant: ${key}`, error);
    }
  }

  private async performCleanup(): Promise<void> {
    const now = Date.now();
    const toEvict: string[] = [];

    for (const [key, cached] of this.cache.entries()) {
      if (!this.isValid(cached)) {
        toEvict.push(key);
      }
    }

    for (const key of toEvict) {
      const cached = this.cache.get(key);
      if (cached) {
        await this.evict(key, cached);
      }
    }

    if (toEvict.length > 0) {
      this.logger.log(`Cleaned up ${toEvict.length} expired connections`);
    }
  }

  async remove(tenantId: string): Promise<void> {
    const cached = this.cache.get(tenantId);
    if (cached) {
      await this.evict(tenantId, cached);
    }
  }

  async clear(): Promise<void> {
    const evictionPromises = Array.from(this.cache.entries()).map(
      ([key, cached]) => this.evict(key, cached)
    );

    await Promise.all(evictionPromises);
    this.cache.clear();
    this.logger.log('Cleared all cached connections');
  }

  getStats(): CacheStats {
    const totalConnections = this.cache.size;
    const activeConnections = Array.from(this.cache.values()).filter(
      (cached) => cached.connection.readyState === 1
    ).length;

    const cacheHitRate =
      this.cacheHits / (this.cacheHits + this.cacheMisses) || 0;
    const averageAccessTime =
      this.totalAccesses > 0 ? this.totalAccessTime / this.totalAccesses : 0;

    // Estimate memory usage (rough calculation)
    const memoryUsage = totalConnections * 1024 * 1024; // 1MB per connection estimate

    return {
      totalConnections,
      activeConnections,
      cacheHitRate,
      averageAccessTime,
      memoryUsage,
      evictedConnections: this.evictedConnections,
    };
  }

  getCachedTenants(): string[] {
    return Array.from(this.cache.keys());
  }

  getCacheInfo(tenantId: string): CachedConnection | undefined {
    return this.cache.get(tenantId);
  }
}
