export interface ConnectionMetrics {
  tenantId: string;
  requestCount: number;
  activeConnections: number;
  lastActivity: Date;
  averageResponseTime: number;
  errorCount: number;
  peakConcurrency: number;
  totalRequests: number;
  createdAt: Date;
}

export class ConnectionMetricsCollector {
  private metrics: Map<string, ConnectionMetrics> = new Map();
  private readonly METRICS_RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours

  recordRequest(
    tenantId: string,
    responseTime: number,
    hasError: boolean = false
  ): void {
    const existing = this.metrics.get(tenantId);
    const now = new Date();

    if (existing) {
      existing.requestCount++;
      existing.totalRequests++;
      existing.lastActivity = now;
      existing.averageResponseTime =
        (existing.averageResponseTime * (existing.totalRequests - 1) +
          responseTime) /
        existing.totalRequests;

      if (hasError) {
        existing.errorCount++;
      }

      // Update peak concurrency (simplified - in real scenario, track actual concurrent requests)
      if (existing.requestCount > existing.peakConcurrency) {
        existing.peakConcurrency = existing.requestCount;
      }
    } else {
      this.metrics.set(tenantId, {
        tenantId,
        requestCount: 1,
        activeConnections: 0,
        lastActivity: now,
        averageResponseTime: responseTime,
        errorCount: hasError ? 1 : 0,
        peakConcurrency: 1,
        totalRequests: 1,
        createdAt: now,
      });
    }
  }

  updateConnectionCount(tenantId: string, count: number): void {
    const existing = this.metrics.get(tenantId);
    if (existing) {
      existing.activeConnections = count;
    }
  }

  getMetrics(tenantId: string): ConnectionMetrics | undefined {
    return this.metrics.get(tenantId);
  }

  getAllMetrics(): ConnectionMetrics[] {
    return Array.from(this.metrics.values());
  }

  getHighTrafficTenants(threshold: number = 100): ConnectionMetrics[] {
    return this.getAllMetrics()
      .filter((metric) => metric.requestCount > threshold)
      .sort((a, b) => b.requestCount - a.requestCount);
  }

  getLowTrafficTenants(threshold: number = 10): ConnectionMetrics[] {
    return this.getAllMetrics()
      .filter((metric) => metric.requestCount < threshold)
      .sort((a, b) => a.requestCount - b.requestCount);
  }

  getInactiveTenants(
    inactiveThresholdMs: number = 30 * 60 * 1000
  ): ConnectionMetrics[] {
    const now = new Date();
    return this.getAllMetrics()
      .filter(
        (metric) =>
          now.getTime() - metric.lastActivity.getTime() > inactiveThresholdMs
      )
      .sort((a, b) => a.lastActivity.getTime() - b.lastActivity.getTime());
  }

  cleanup(): void {
    const now = new Date();
    for (const [tenantId, metrics] of this.metrics.entries()) {
      if (
        now.getTime() - metrics.lastActivity.getTime() >
        this.METRICS_RETENTION_MS
      ) {
        this.metrics.delete(tenantId);
      }
    }
  }

  resetTenantMetrics(tenantId: string): void {
    this.metrics.delete(tenantId);
  }
}
