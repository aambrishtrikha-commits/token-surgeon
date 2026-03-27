/**
 * Token Budget Manager — enforce hard ceilings per conversation phase.
 */

interface TokenBudget {
  systemPrompt: number;
  entityMemory: number;
  slidingWindow: number;
  ragResults: number;
  currentTurn: number;
  outputReserve: number;
  total: number;
}

interface BudgetState {
  used: Record<keyof Omit<TokenBudget, "total">, number>;
  remaining: number;
  utilizationPercent: number;
  compressionNeeded: boolean;
}

const DEFAULT_BUDGET: TokenBudget = {
  systemPrompt: 500,
  entityMemory: 200,
  slidingWindow: 3000,
  ragResults: 600,
  currentTurn: 500,
  outputReserve: 2000,
  total: 8000,
};

export class BudgetManager {
  private budget: TokenBudget;
  private used: Record<string, number> = {};

  constructor(budget: Partial<TokenBudget> = {}) {
    this.budget = { ...DEFAULT_BUDGET, ...budget };
  }

  allocate(phase: keyof Omit<TokenBudget, "total">, tokens: number): { allowed: number; overflow: number } {
    const limit = this.budget[phase];
    const allowed = Math.min(tokens, limit);
    const overflow = Math.max(0, tokens - limit);
    this.used[phase] = allowed;
    return { allowed, overflow };
  }

  getState(): BudgetState {
    const totalUsed = Object.values(this.used).reduce((a, b) => a + b, 0);
    return {
      used: this.used as any,
      remaining: this.budget.total - totalUsed,
      utilizationPercent: Math.round((totalUsed / this.budget.total) * 100),
      compressionNeeded: totalUsed > this.budget.total * 0.8,
    };
  }

  shouldCompress(): boolean {
    return this.getState().compressionNeeded;
  }
}
