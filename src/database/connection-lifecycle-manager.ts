import { Injectable, Logger } from '@nestjs/common';
import { Connection } from 'mongoose';
import { ConnectionMetrics } from './connection-metrics';
import { PoolOptimizationResult } from './connection-pool-optimizer';

export interface ConnectionLifecycleState {
  tenantId: string;
  state: 'CREATING' | 'ACTIVE' | 'IDLE' | 'OPTIMIZING' | 'CLOSING' | 'CLOSED';
  createdAt: Date;
  lastActivity: Date;
  totalRequests: number;
  currentPoolSize: number;
  maxPoolSize: number;
  minPoolSize: number;
  idleTime: number;
  optimizationHistory: PoolOptimizationResult[];
  lastOptimization: Date;
}

@Injectable()
export class ConnectionLifecycleManager {
  private readonly logger = new Logger(ConnectionLifecycleManager.name);
  private lifecycleStates: Map<string, ConnectionLifecycleState> = new Map();

  // Lifecycle thresholds
  private readonly IDLE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes
  private readonly OPTIMIZATION_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
  private readonly MAX_IDLE_TIME_MS = 30 * 60 * 1000; // 30 minutes
  private readonly CLEANUP_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes

  constructor() {
    // Start lifecycle management
    setInterval(() => this.manageLifecycle(), this.CLEANUP_INTERVAL_MS);
  }

  initializeTenant(
    tenantId: string,
    initialConfig: any
  ): ConnectionLifecycleState {
    const state: ConnectionLifecycleState = {
      tenantId,
      state: 'CREATING',
      createdAt: new Date(),
      lastActivity: new Date(),
      totalRequests: 0,
      currentPoolSize: 0,
      maxPoolSize: initialConfig.maxPoolSize || 10,
      minPoolSize: initialConfig.minPoolSize || 2,
      idleTime: 0,
      optimizationHistory: [],
      lastOptimization: new Date(),
    };

    this.lifecycleStates.set(tenantId, state);
    this.logger.log(`Initialized lifecycle for tenant: ${tenantId}`);
    return state;
  }

  updateActivity(tenantId: string, requestCount: number = 1): void {
    const state = this.lifecycleStates.get(tenantId);
    if (state) {
      state.lastActivity = new Date();
      state.totalRequests += requestCount;
      state.idleTime = 0;

      if (state.state === 'IDLE') {
        state.state = 'ACTIVE';
        this.logger.log(`Tenant ${tenantId} became active`);
      }
    }
  }

  updatePoolSize(
    tenantId: string,
    currentSize: number,
    maxSize: number,
    minSize: number
  ): void {
    const state = this.lifecycleStates.get(tenantId);
    if (state) {
      state.currentPoolSize = currentSize;
      state.maxPoolSize = maxSize;
      state.minPoolSize = minSize;
    }
  }

  recordOptimization(
    tenantId: string,
    optimization: PoolOptimizationResult
  ): void {
    const state = this.lifecycleStates.get(tenantId);
    if (state) {
      state.optimizationHistory.push(optimization);
      state.lastOptimization = new Date();
      state.state = 'OPTIMIZING';

      // Keep only last 10 optimizations
      if (state.optimizationHistory.length > 10) {
        state.optimizationHistory = state.optimizationHistory.slice(-10);
      }

      this.logger.log(
        `Recorded optimization for tenant: ${tenantId}, confidence: ${optimization.confidence}`
      );
    }
  }

  markAsIdle(tenantId: string): void {
    const state = this.lifecycleStates.get(tenantId);
    if (state && state.state === 'ACTIVE') {
      state.state = 'IDLE';
      this.logger.log(`Tenant ${tenantId} marked as idle`);
    }
  }

  markAsClosing(tenantId: string): void {
    const state = this.lifecycleStates.get(tenantId);
    if (state) {
      state.state = 'CLOSING';
      this.logger.log(`Tenant ${tenantId} marked for closing`);
    }
  }

  markAsClosed(tenantId: string): void {
    const state = this.lifecycleStates.get(tenantId);
    if (state) {
      state.state = 'CLOSED';
      this.logger.log(`Tenant ${tenantId} connection closed`);
    }
  }

  private manageLifecycle(): void {
    const now = new Date();

    for (const [tenantId, state] of this.lifecycleStates.entries()) {
      const timeSinceLastActivity =
        now.getTime() - state.lastActivity.getTime();

      // Update idle time
      if (state.state === 'IDLE' || state.state === 'ACTIVE') {
        state.idleTime = timeSinceLastActivity;
      }

      // Check if tenant should be marked as idle
      if (
        state.state === 'ACTIVE' &&
        timeSinceLastActivity > this.IDLE_THRESHOLD_MS
      ) {
        this.markAsIdle(tenantId);
      }

      // Check if tenant should be closed due to inactivity
      if (
        state.idleTime > this.MAX_IDLE_TIME_MS &&
        state.state !== 'CLOSING' &&
        state.state !== 'CLOSED'
      ) {
        this.markAsClosing(tenantId);
        this.logger.log(
          `Tenant ${tenantId} marked for closing due to inactivity (${state.idleTime}ms)`
        );
      }
    }
  }

  getTenantsNeedingOptimization(): string[] {
    const now = new Date();
    const tenants: string[] = [];

    for (const [tenantId, state] of this.lifecycleStates.entries()) {
      const timeSinceLastOptimization =
        now.getTime() - state.lastOptimization.getTime();

      if (
        timeSinceLastOptimization > this.OPTIMIZATION_INTERVAL_MS &&
        state.state === 'ACTIVE' &&
        state.totalRequests > 10
      ) {
        tenants.push(tenantId);
      }
    }

    return tenants;
  }

  getTenantsToClose(): string[] {
    const tenants: string[] = [];

    for (const [tenantId, state] of this.lifecycleStates.entries()) {
      if (
        state.state === 'CLOSING' ||
        (state.state === 'IDLE' && state.idleTime > this.MAX_IDLE_TIME_MS)
      ) {
        tenants.push(tenantId);
      }
    }

    return tenants;
  }

  getLifecycleState(tenantId: string): ConnectionLifecycleState | undefined {
    return this.lifecycleStates.get(tenantId);
  }

  getAllLifecycleStates(): ConnectionLifecycleState[] {
    return Array.from(this.lifecycleStates.values());
  }

  getLifecycleSummary(): {
    totalTenants: number;
    activeTenants: number;
    idleTenants: number;
    closingTenants: number;
    closedTenants: number;
    averageIdleTime: number;
    totalRequests: number;
  } {
    const states = this.getAllLifecycleStates();

    const activeTenants = states.filter((s) => s.state === 'ACTIVE').length;
    const idleTenants = states.filter((s) => s.state === 'IDLE').length;
    const closingTenants = states.filter((s) => s.state === 'CLOSING').length;
    const closedTenants = states.filter((s) => s.state === 'CLOSED').length;

    const averageIdleTime =
      states.reduce((sum, s) => sum + s.idleTime, 0) / states.length;
    const totalRequests = states.reduce((sum, s) => sum + s.totalRequests, 0);

    return {
      totalTenants: states.length,
      activeTenants,
      idleTenants,
      closingTenants,
      closedTenants,
      averageIdleTime,
      totalRequests,
    };
  }

  cleanup(): void {
    // Remove closed connections that are very old
    const now = new Date();
    const cleanupThreshold = 24 * 60 * 60 * 1000; // 24 hours

    for (const [tenantId, state] of this.lifecycleStates.entries()) {
      if (
        state.state === 'CLOSED' &&
        now.getTime() - state.lastActivity.getTime() > cleanupThreshold
      ) {
        this.lifecycleStates.delete(tenantId);
        this.logger.log(`Cleaned up lifecycle state for tenant: ${tenantId}`);
      }
    }
  }
}
