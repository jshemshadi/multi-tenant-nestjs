import { Injectable, Logger } from '@nestjs/common';
import { Connection } from 'mongoose';
import { ConnectionMetrics } from './connection-metrics';

export interface PoolOptimizationResult {
  recommendedMaxPoolSize: number;
  recommendedMinPoolSize: number;
  recommendedMaxIdleTime: number;
  optimizationReason: string;
  confidence: number; // 0-1
}

@Injectable()
export class ConnectionPoolOptimizer {
  private readonly logger = new Logger(ConnectionPoolOptimizer.name);

  optimizePoolForTenant(metrics: ConnectionMetrics): PoolOptimizationResult {
    const { requestCount, averageResponseTime, errorCount, peakConcurrency } =
      metrics;

    // Calculate optimization based on multiple factors
    const trafficScore = this.calculateTrafficScore(metrics);
    const performanceScore = this.calculatePerformanceScore(metrics);
    const reliabilityScore = this.calculateReliabilityScore(metrics);

    const overallScore =
      (trafficScore + performanceScore + reliabilityScore) / 3;

    return this.generateOptimization(overallScore, metrics);
  }

  private calculateTrafficScore(metrics: ConnectionMetrics): number {
    const { requestCount, peakConcurrency } = metrics;

    // Normalize request count (0-1 scale)
    const normalizedRequests = Math.min(requestCount / 1000, 1);

    // Normalize peak concurrency (0-1 scale)
    const normalizedConcurrency = Math.min(peakConcurrency / 100, 1);

    return (normalizedRequests + normalizedConcurrency) / 2;
  }

  private calculatePerformanceScore(metrics: ConnectionMetrics): number {
    const { averageResponseTime } = metrics;

    // Lower response time = higher score
    if (averageResponseTime < 100) return 1.0;
    if (averageResponseTime < 500) return 0.8;
    if (averageResponseTime < 1000) return 0.6;
    if (averageResponseTime < 2000) return 0.4;
    return 0.2;
  }

  private calculateReliabilityScore(metrics: ConnectionMetrics): number {
    const { errorCount, totalRequests } = metrics;

    if (totalRequests === 0) return 1.0;

    const errorRate = errorCount / totalRequests;

    // Lower error rate = higher score
    if (errorRate < 0.01) return 1.0; // < 1% error rate
    if (errorRate < 0.05) return 0.8; // < 5% error rate
    if (errorRate < 0.1) return 0.6; // < 10% error rate
    if (errorRate < 0.2) return 0.4; // < 20% error rate
    return 0.2;
  }

  private generateOptimization(
    score: number,
    metrics: ConnectionMetrics
  ): PoolOptimizationResult {
    const { requestCount, averageResponseTime, errorCount } = metrics;

    if (score >= 0.8) {
      // High-performance tenant - maximize resources
      return {
        recommendedMaxPoolSize: Math.min(100, Math.max(50, requestCount / 10)),
        recommendedMinPoolSize: Math.min(20, Math.max(10, requestCount / 50)),
        recommendedMaxIdleTime: 120000, // 2 minutes
        optimizationReason: 'High-performance tenant with excellent metrics',
        confidence: 0.9,
      };
    } else if (score >= 0.6) {
      // Medium-performance tenant - balanced approach
      return {
        recommendedMaxPoolSize: Math.min(50, Math.max(20, requestCount / 20)),
        recommendedMinPoolSize: Math.min(10, Math.max(5, requestCount / 100)),
        recommendedMaxIdleTime: 60000, // 1 minute
        optimizationReason: 'Medium-performance tenant with good metrics',
        confidence: 0.7,
      };
    } else if (score >= 0.4) {
      // Low-performance tenant - conservative approach
      return {
        recommendedMaxPoolSize: Math.min(20, Math.max(10, requestCount / 50)),
        recommendedMinPoolSize: Math.min(5, Math.max(2, requestCount / 200)),
        recommendedMaxIdleTime: 30000, // 30 seconds
        optimizationReason:
          'Low-performance tenant, using conservative settings',
        confidence: 0.6,
      };
    } else {
      // Poor-performance tenant - minimal resources
      return {
        recommendedMaxPoolSize: Math.min(10, Math.max(5, requestCount / 100)),
        recommendedMinPoolSize: 1,
        recommendedMaxIdleTime: 15000, // 15 seconds
        optimizationReason:
          'Poor-performance tenant, minimal resource allocation',
        confidence: 0.5,
      };
    }
  }

  shouldOptimizeNow(
    metrics: ConnectionMetrics,
    lastOptimization: Date
  ): boolean {
    const now = new Date();
    const timeSinceLastOptimization =
      now.getTime() - lastOptimization.getTime();

    // Don't optimize too frequently
    if (timeSinceLastOptimization < 5 * 60 * 1000) {
      // 5 minutes
      return false;
    }

    // Optimize if there are significant changes
    const hasSignificantTrafficChange = metrics.requestCount > 50; // Minimum traffic threshold
    const hasPerformanceIssues = metrics.averageResponseTime > 1000; // > 1 second
    const hasHighErrorRate =
      metrics.errorCount / Math.max(metrics.totalRequests, 1) > 0.1; // > 10%

    return (
      hasSignificantTrafficChange || hasPerformanceIssues || hasHighErrorRate
    );
  }

  getOptimizationSummary(optimizations: PoolOptimizationResult[]): {
    totalTenants: number;
    highPerformance: number;
    mediumPerformance: number;
    lowPerformance: number;
    averageConfidence: number;
    recommendedActions: string[];
  } {
    const highPerformance = optimizations.filter(
      (opt) => opt.confidence >= 0.8
    ).length;
    const mediumPerformance = optimizations.filter(
      (opt) => opt.confidence >= 0.6 && opt.confidence < 0.8
    ).length;
    const lowPerformance = optimizations.filter(
      (opt) => opt.confidence < 0.6
    ).length;

    const averageConfidence =
      optimizations.reduce((sum, opt) => sum + opt.confidence, 0) /
      optimizations.length;

    const recommendedActions: string[] = [];

    if (highPerformance > 0) {
      recommendedActions.push(
        `Consider scaling up ${highPerformance} high-performance tenants`
      );
    }

    if (lowPerformance > 0) {
      recommendedActions.push(
        `Investigate performance issues for ${lowPerformance} low-performance tenants`
      );
    }

    if (averageConfidence < 0.7) {
      recommendedActions.push(
        'Overall confidence is low, consider manual review'
      );
    }

    return {
      totalTenants: optimizations.length,
      highPerformance,
      mediumPerformance,
      lowPerformance,
      averageConfidence,
      recommendedActions,
    };
  }
}
