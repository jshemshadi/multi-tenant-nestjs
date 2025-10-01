import { Injectable, Logger } from '@nestjs/common';
import { Connection } from 'mongoose';
import { ConnectionMetrics } from './connection-metrics';
import { ConnectionLifecycleState } from './connection-lifecycle-manager';

export interface CleanupRule {
  name: string;
  condition: (
    metrics: ConnectionMetrics,
    lifecycle: ConnectionLifecycleState
  ) => boolean;
  action: (tenantId: string) => Promise<void>;
  priority: number; // Higher number = higher priority
  description: string;
}

export interface CleanupResult {
  tenantId: string;
  ruleName: string;
  action: string;
  success: boolean;
  error?: string;
  timestamp: Date;
}

@Injectable()
export class AutoCleanupManager {
  private readonly logger = new Logger(AutoCleanupManager.name);
  private cleanupRules: CleanupRule[] = [];
  private cleanupHistory: CleanupResult[] = [];
  private readonly maxHistorySize = 1000;
  private readonly cleanupInterval = 2 * 60 * 1000; // 2 minutes
  private cleanupCallback?: () => Promise<void>;

  constructor() {
    this.initializeDefaultRules();
    setInterval(() => this.performAutoCleanup(), this.cleanupInterval);
  }

  setCleanupCallback(callback: () => Promise<void>): void {
    this.cleanupCallback = callback;
  }

  private initializeDefaultRules(): void {
    // Rule 1: Close connections for inactive tenants
    this.addRule({
      name: 'inactive_tenant_cleanup',
      condition: (metrics, lifecycle) => {
        const timeSinceLastActivity =
          Date.now() - metrics.lastActivity.getTime();
        return timeSinceLastActivity > 30 * 60 * 1000; // 30 minutes
      },
      action: async (tenantId) => {
        this.logger.log(
          `Auto-closing inactive connection for tenant: ${tenantId}`
        );
        // The actual connection closing is handled by DatabaseService
        // This is just a placeholder for the rule action
      },
      priority: 1,
      description:
        'Close connections for tenants inactive for more than 30 minutes',
    });

    // Rule 2: Close connections for low-traffic tenants
    this.addRule({
      name: 'low_traffic_cleanup',
      condition: (metrics, lifecycle) => {
        return (
          metrics.requestCount < 5 &&
          Date.now() - metrics.lastActivity.getTime() > 10 * 60 * 1000
        ); // 10 minutes
      },
      action: async (tenantId) => {
        this.logger.log(
          `Auto-closing low-traffic connection for tenant: ${tenantId}`
        );
        // The actual connection closing is handled by DatabaseService
      },
      priority: 2,
      description: 'Close connections for low-traffic tenants',
    });

    // Rule 3: Close connections with high error rates
    this.addRule({
      name: 'high_error_rate_cleanup',
      condition: (metrics, lifecycle) => {
        const errorRate =
          metrics.errorCount / Math.max(metrics.totalRequests, 1);
        return errorRate > 0.5 && metrics.totalRequests > 10; // 50% error rate
      },
      action: async (tenantId) => {
        this.logger.log(
          `Auto-closing high-error-rate connection for tenant: ${tenantId}`
        );
        // The actual connection closing is handled by DatabaseService
      },
      priority: 3,
      description: 'Close connections with error rate > 50%',
    });

    // Rule 4: Close connections for tenants with poor performance
    this.addRule({
      name: 'poor_performance_cleanup',
      condition: (metrics, lifecycle) => {
        return (
          metrics.averageResponseTime > 5000 && // 5 seconds
          metrics.totalRequests > 20
        );
      },
      action: async (tenantId) => {
        this.logger.log(
          `Auto-closing poor-performance connection for tenant: ${tenantId}`
        );
        // The actual connection closing is handled by DatabaseService
      },
      priority: 4,
      description: 'Close connections with average response time > 5 seconds',
    });

    // Rule 5: Close connections for tenants with too many concurrent connections
    this.addRule({
      name: 'excessive_connections_cleanup',
      condition: (metrics, lifecycle) => {
        return lifecycle.currentPoolSize > 100; // Too many connections
      },
      action: async (tenantId) => {
        this.logger.log(
          `Auto-closing excessive-connections for tenant: ${tenantId}`
        );
        // The actual connection closing is handled by DatabaseService
      },
      priority: 5,
      description: 'Close connections with excessive pool size',
    });
  }

  addRule(rule: CleanupRule): void {
    this.cleanupRules.push(rule);
    this.cleanupRules.sort((a, b) => b.priority - a.priority); // Sort by priority
    this.logger.log(`Added cleanup rule: ${rule.name}`);
  }

  removeRule(ruleName: string): void {
    this.cleanupRules = this.cleanupRules.filter(
      (rule) => rule.name !== ruleName
    );
    this.logger.log(`Removed cleanup rule: ${ruleName}`);
  }

  async performAutoCleanup(): Promise<void> {
    this.logger.debug('Performing auto cleanup...');

    // Call the cleanup callback if it's set
    if (this.cleanupCallback) {
      try {
        await this.cleanupCallback();
      } catch (error) {
        this.logger.error('Error during auto cleanup:', error);
      }
    }
  }

  async evaluateCleanupRules(
    tenantId: string,
    metrics: ConnectionMetrics,
    lifecycle: ConnectionLifecycleState
  ): Promise<CleanupResult[]> {
    const results: CleanupResult[] = [];

    for (const rule of this.cleanupRules) {
      try {
        if (rule.condition(metrics, lifecycle)) {
          const result: CleanupResult = {
            tenantId,
            ruleName: rule.name,
            action: rule.description,
            success: false,
            timestamp: new Date(),
          };

          try {
            await rule.action(tenantId);
            result.success = true;
            this.logger.log(
              `Cleanup rule '${rule.name}' executed successfully for tenant: ${tenantId}`
            );
          } catch (error) {
            result.error =
              error instanceof Error ? error.message : 'Unknown error';
            this.logger.error(
              `Cleanup rule '${rule.name}' failed for tenant: ${tenantId}`,
              error
            );
          }

          results.push(result);
          this.addToHistory(result);
        }
      } catch (error) {
        this.logger.error(
          `Error evaluating cleanup rule '${rule.name}' for tenant: ${tenantId}`,
          error
        );
      }
    }

    return results;
  }

  private addToHistory(result: CleanupResult): void {
    this.cleanupHistory.push(result);

    // Keep only recent history
    if (this.cleanupHistory.length > this.maxHistorySize) {
      this.cleanupHistory = this.cleanupHistory.slice(-this.maxHistorySize);
    }
  }

  getCleanupHistory(tenantId?: string): CleanupResult[] {
    if (tenantId) {
      return this.cleanupHistory.filter(
        (result) => result.tenantId === tenantId
      );
    }
    return [...this.cleanupHistory];
  }

  getCleanupStats(): {
    totalRules: number;
    totalCleanups: number;
    successfulCleanups: number;
    failedCleanups: number;
    recentCleanups: number;
  } {
    const totalCleanups = this.cleanupHistory.length;
    const successfulCleanups = this.cleanupHistory.filter(
      (r) => r.success
    ).length;
    const failedCleanups = totalCleanups - successfulCleanups;

    // Recent cleanups (last 24 hours)
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const recentCleanups = this.cleanupHistory.filter(
      (r) => r.timestamp.getTime() > oneDayAgo
    ).length;

    return {
      totalRules: this.cleanupRules.length,
      totalCleanups,
      successfulCleanups,
      failedCleanups,
      recentCleanups,
    };
  }

  getActiveRules(): CleanupRule[] {
    return [...this.cleanupRules];
  }

  async executeRule(
    ruleName: string,
    tenantId: string
  ): Promise<CleanupResult | null> {
    const rule = this.cleanupRules.find((r) => r.name === ruleName);
    if (!rule) {
      this.logger.warn(`Cleanup rule not found: ${ruleName}`);
      return null;
    }

    const result: CleanupResult = {
      tenantId,
      ruleName: rule.name,
      action: rule.description,
      success: false,
      timestamp: new Date(),
    };

    try {
      await rule.action(tenantId);
      result.success = true;
      this.addToHistory(result);
      this.logger.log(
        `Manually executed cleanup rule '${ruleName}' for tenant: ${tenantId}`
      );
    } catch (error) {
      result.error = error instanceof Error ? error.message : 'Unknown error';
      this.addToHistory(result);
      this.logger.error(
        `Manual execution of cleanup rule '${ruleName}' failed for tenant: ${tenantId}`,
        error
      );
    }

    return result;
  }

  getCleanupRecommendations(
    metrics: ConnectionMetrics,
    lifecycle: ConnectionLifecycleState
  ): string[] {
    const recommendations: string[] = [];

    // Check each rule and provide recommendations
    for (const rule of this.cleanupRules) {
      if (rule.condition(metrics, lifecycle)) {
        recommendations.push(rule.description);
      }
    }

    // Add general recommendations
    if (metrics.averageResponseTime > 2000) {
      recommendations.push(
        'Consider optimizing database queries or increasing connection pool size'
      );
    }

    if (metrics.errorCount / Math.max(metrics.totalRequests, 1) > 0.1) {
      recommendations.push('Investigate and fix database connection issues');
    }

    if (lifecycle.currentPoolSize > 50) {
      recommendations.push(
        'Consider reducing connection pool size to save resources'
      );
    }

    return recommendations;
  }
}
