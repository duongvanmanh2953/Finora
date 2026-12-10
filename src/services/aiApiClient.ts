import type { FinanceData } from '../types';
import type { AIChatMessage, ActionPlan, AIUsageMetrics } from '../server/ai/types';
import { authenticatedApi } from './authenticatedApi';
import { aiService } from '../server/ai/aiService';
import type { ExecutionResult } from '../server/ai/aiActionExecutor';

export class AIApiClient {
  public async sendMessage(
    text: string,
    data: FinanceData,
    history: AIChatMessage[] = []
  ): Promise<AIChatMessage> {
    const turns = history.flatMap((message, index) => {
      const question = history[index - 1];
      return message.source === 'gemini' && question?.sender === 'user' ? [
        { role: 'user', text: question.text },
        { role: 'model', text: message.text }
      ] : [];
    }).slice(-6);
    return aiService.handleMessage(text, data, undefined, () =>
      authenticatedApi<string>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ text, history: turns })
      })
    );
  }

  public async executeActionPlan(
    planId: string,
    data: FinanceData
  ): Promise<ExecutionResult> {
    return aiService.executeActionPlan(planId, data);
  }

  public updateActionInPlan(
    planId: string,
    actionId: string,
    proposedValues: Record<string, any>,
    isSelected?: boolean
  ): ActionPlan | null {
    return aiService.updateActionInPlan(planId, actionId, proposedValues, isSelected);
  }

  public getUsage(data: FinanceData): AIUsageMetrics {
    return aiService.getUsage(data);
  }

}

export const aiApiClient = new AIApiClient();
