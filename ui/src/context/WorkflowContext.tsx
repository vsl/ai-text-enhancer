'use client';

import React, { createContext, useContext, useState, useRef, useCallback, useEffect, useLayoutEffect, useMemo } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { AiConfig, AssistantSettingsPatch, Workflow, Result } from '@/lib/types';
import { DEFAULT_WORKFLOWS, DEFAULT_OPTIONS, AUTH_ERROR_MESSAGES, normalizeAiConfig } from '@/lib/constants';
import { API_BASE_URL } from '@/lib/runtime-config';
import { getErrorMessage } from '@/lib/utils';
import { useAuth } from './AuthContext';
import type { BatchRequest, BatchResponse, BatchSelection } from '../../../backend/src/types/api.types';

type AssistantSettings = Pick<AiConfig, 'aiRoleId' | 'options'>;

function createAssistants(models: string[], settings: AssistantSettings, firstId: number): AiConfig[] {
  return models.map((model, index) => ({
    id: firstId + index,
    model,
    aiRoleId: settings.aiRoleId,
    options: { ...settings.options },
    enabled: true,
  }));
}

function nextAssistantId(configs: AiConfig[]) {
  return configs.reduce((nextId, config) => Math.max(nextId, config.id + 1), 1);
}

/**
 * WorkflowContext interface defining the shape of the context
 */
interface WorkflowContextType {
  // State
  workflows: Workflow[];
  selectedWorkflow: string;
  configs: AiConfig[];
  results: Map<number, Result>;
  selection?: BatchSelection;
  isGenerating: boolean;
  inputText: string;
  contextText: string;

  // Workflow management
  handleCreateWorkflow: (name: string) => void;
  handleLoadWorkflow: (name: string) => void;
  handleDeleteWorkflow: (name: string) => void;

  // Config management
  handleSaveConfig: (config: AiConfig) => void;
  handleAddAssistants: (models: string[], settings: AssistantSettings) => boolean;
  handleEditAllAssistants: (patch: AssistantSettingsPatch) => void;
  handleRemoveConfig: (id: number) => void;
  handleToggleAssistant: (id: number) => void;
  handleCopyConfig: (id: number) => void;

  // Text management
  setInputText: (text: string) => void;
  setContextText: (text: string) => void;

  // Generation
  handleGenerate: () => Promise<void>;
  handleCancel: () => void;
}

const WorkflowContext = createContext<WorkflowContextType | undefined>(undefined);

/**
 * WorkflowProvider component
 */
export function WorkflowProvider({ children }: { children: React.ReactNode }) {
  const { getAuthToken, updateTokenBalance, resetSession, tierLimits } = useAuth();

  // Persistent state using localStorage
  const [workflows, setWorkflows] = useLocalStorage<Workflow[]>(
    'aiTextEnhancerWorkflows',
    DEFAULT_WORKFLOWS
  );
  const [selectedWorkflow, setSelectedWorkflow] = useLocalStorage<string>(
    'aiTextEnhancerLastSelectedWorkflow',
    DEFAULT_WORKFLOWS[0].name
  );

  const activeWorkflow = workflows.find(workflow => workflow.name === selectedWorkflow);
  const configs = useMemo(() => activeWorkflow?.configs.map(normalizeAiConfig) ?? [], [activeWorkflow]);
  const comparisonSetup = useMemo(() => JSON.stringify([selectedWorkflow, configs]), [selectedWorkflow, configs]);

  // Local state
  const [results, setResults] = useState<Map<number, Result>>(new Map());
  const [selection, setSelection] = useState<BatchSelection>();
  const [isGenerating, setIsGenerating] = useState(false);
  const [inputText, setInputText] = useState('');
  const [contextText, setContextText] = useState('');

  // Ref for AbortController
  const abortControllerRef = useRef<AbortController | null>(null);

  // Results belong to one workflow and setup, including edits made in another tab.
  useLayoutEffect(() => {
    setIsGenerating(false);
    setResults(previous => previous.size ? new Map() : previous);
    setSelection(undefined);
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, [comparisonSetup]);

  const updateConfigs = useCallback((update: (current: AiConfig[]) => AiConfig[] | null) => {
    let applied = false;
    setWorkflows(prevWorkflows => {
      return prevWorkflows.map(workflow => {
        if (workflow.name !== selectedWorkflow) return workflow;
        const updated = update(workflow.configs.map(normalizeAiConfig));
        if (!updated) return workflow;
        applied = true;
        return { ...workflow, configs: updated };
      });
    });
    return applied;
  }, [selectedWorkflow, setWorkflows]);

  useEffect(() => {
    if (workflows.length > 0 && !workflows.some(workflow => workflow.name === selectedWorkflow)) {
      setSelectedWorkflow(workflows[0].name);
    }
  }, [selectedWorkflow, workflows, setSelectedWorkflow]);

  /**
   * Create a new workflow
   */
  const handleCreateWorkflow = useCallback((newWorkflowName: string) => {
    const models = DEFAULT_WORKFLOWS[0].configs.map(config => config.model);
    const configs = createAssistants(models, {
      aiRoleId: 'editor',
      options: DEFAULT_OPTIONS,
    }, 1);
    const newWorkflow: Workflow = { name: newWorkflowName, configs };

    setWorkflows(current => [...current, newWorkflow]);
    setSelectedWorkflow(newWorkflow.name);
  }, [setWorkflows, setSelectedWorkflow]);

  /**
   * Load a workflow by name
   */
  const handleLoadWorkflow = useCallback((name: string) => {
    const workflowToLoad = workflows.find(w => w.name === name) || workflows[0];
    if (workflowToLoad) {
      setSelectedWorkflow(workflowToLoad.name);
    }
  }, [workflows, setSelectedWorkflow]);

  /**
   * Delete a workflow
   */
  const handleDeleteWorkflow = useCallback((name: string) => {
    const updatedWorkflows = workflows.filter(w => w.name !== name);
    setWorkflows(updatedWorkflows);

    if (selectedWorkflow === name) {
      if (updatedWorkflows.length > 0) {
        // Load the first workflow
        const firstWorkflow = updatedWorkflows[0];
        setSelectedWorkflow(firstWorkflow.name);
      } else {
        setSelectedWorkflow('');
      }
    }
  }, [workflows, selectedWorkflow, setWorkflows, setSelectedWorkflow]);

  /**
   * Save or update a config
   */
  const handleSaveConfig = useCallback((updatedConfig: AiConfig) => {
    updateConfigs(current => {
      const existingIndex = current.findIndex(config => config.id === updatedConfig.id);
      if (existingIndex < 0) {
        return current.length < tierLimits.maxBatchSize ? [...current, updatedConfig] : null;
      }
      return current.map((config, index) => index === existingIndex ? updatedConfig : config);
    });
  }, [updateConfigs, tierLimits.maxBatchSize]);

  const handleAddAssistants = useCallback((models: string[], settings: AssistantSettings) => {
    if (!models.length || new Set(models).size !== models.length ||
      models.some(model => !tierLimits.availableModels.includes(model))) return false;

    return updateConfigs(current => {
      if (current.length + models.length > tierLimits.maxBatchSize) return null;
      return [...current, ...createAssistants(models, settings, nextAssistantId(current))];
    });
  }, [updateConfigs, tierLimits]);

  const handleEditAllAssistants = useCallback((patch: AssistantSettingsPatch) => {
    if (!patch.aiRoleId && !Object.keys(patch.options ?? {}).length) return;
    updateConfigs(current => current.map(config => {
      const options = Object.assign({}, config.options, patch.options);
      if (patch.options?.shorten) options.lengthen = false;
      else if (patch.options?.lengthen) options.shorten = false;

      return { ...config, aiRoleId: patch.aiRoleId ?? config.aiRoleId, options };
    }));
  }, [updateConfigs]);

  /**
   * Remove a config
   */
  const handleRemoveConfig = useCallback((id: number) => {
    updateConfigs(current => current.filter(config => config.id !== id));
  }, [updateConfigs]);

  /**
   * Toggle assistant enabled/disabled
   */
  const handleToggleAssistant = useCallback((id: number) => {
    updateConfigs(current => current.map(config => config.id === id
      ? { ...config, enabled: !config.enabled }
      : config));
  }, [updateConfigs]);

  /**
   * Copy a config
   */
  const handleCopyConfig = useCallback((id: number) => {
    updateConfigs(current => {
      const originalIndex = current.findIndex(config => config.id === id);
      if (originalIndex < 0 || current.length >= tierLimits.maxBatchSize) return null;
      const configToCopy = current[originalIndex];
      const newConfig = { ...configToCopy, id: nextAssistantId(current), enabled: true, options: { ...configToCopy.options } };
      const updated = [...current];
      updated.splice(originalIndex + 1, 0, newConfig);
      return updated;
    });
  }, [updateConfigs, tierLimits.maxBatchSize]);

  /**
   * Generate enhanced text with API integration
   */
  const handleGenerate = useCallback(async () => {
    // Filter to only enabled configs
    const enabledConfigs = configs.filter(c => c.enabled);
    
    // Validate inputs
    if (abortControllerRef.current || !inputText.trim() || enabledConfigs.length === 0) return;

    // Create new abort controller
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setSelection(undefined);

    // Set loading state for all enabled assistants
    setResults(() => {
      const newResults = new Map<number, Result>();
      enabledConfigs.forEach(config => {
        newResults.set(config.id, {
          configId: config.id,
          text: '',
          isLoading: true,
          error: false,
        });
      });
      return newResults;
    });

    // Build request payload
    const assistants: BatchRequest['assistants'] = enabledConfigs.map(config => {
      const { languageLevel, translateTo, ...options } = config.options;
      return {
        id: config.id.toString(),
        model: config.model,
        aiRoleId: config.aiRoleId,
        userText: inputText,
        contextText,
        options: {
          ...options,
          languageLevel: languageLevel || 'default',
          ...(translateTo && { translateTo }),
        },
      };
    });
    const request: BatchRequest = { assistants };

    let requestErrorMessage: string | undefined;
    try {
      // Get auth token
      const token = await getAuthToken();
      controller.signal.throwIfAborted();

      // Make API request
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      };

      const response = await fetch(`${API_BASE_URL}/enhance`, {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(request),
      });

      // Check if request was aborted
      controller.signal.throwIfAborted();

      // Check if response is ok
      if (!response.ok) {
        // Replace an expired anonymous session and reload.
        if (response.status === 401) {
          await resetSession();
          window.location.reload();
          return; // Exit early since page will reload
        }

        const errorBody = await response.json().catch(() => null) as { error?: { code?: string } } | null;
        const code = errorBody?.error?.code || (response.status === 429 ? 'QUOTA_EXCEEDED' : '');
        requestErrorMessage = AUTH_ERROR_MESSAGES[code] || getErrorMessage(code);
        throw new Error(`API request failed with status ${response.status}`);
      }

      // Parse response
      const responseData = await response.json() as BatchResponse;
      controller.signal.throwIfAborted();
      setSelection(responseData.selection);

      // Calculate total tokens used from all successful results BEFORE updating state
      const totalTokensUsed = responseData.results.reduce((total, res) => {
        if (res.status === 'success') {
          return total + (res.total_tokens || 0);
        }
        return total;
      }, 0);

      // Update results based on API response
      setResults(prevResults => {
        const newResults = new Map(prevResults);
        responseData.results.forEach((res) => {
          const configId = parseInt(res.id, 10);
          if (res.status === 'success') {
            newResults.set(configId, {
              configId,
              text: res.enhancedText,
              isLoading: false,
              error: false,
            });
          } else {
            // Try to get auth-specific error message first
            const errorMessage = AUTH_ERROR_MESSAGES[res.error?.code] || getErrorMessage(res.error?.code);
            newResults.set(configId, {
              configId,
              text: errorMessage,
              isLoading: false,
              error: true,
            });
          }
        });
        return newResults;
      });

      // Update token balance locally using tokens from response
      if (totalTokensUsed > 0) {
        updateTokenBalance(totalTokensUsed);
      }

    } catch (error: unknown) {
      if (abortControllerRef.current !== controller) return;
      const caughtError = error instanceof Error ? error : new Error('Unknown error');
      if (caughtError.name === 'AbortError') {
        console.log('Request cancelled by user.');
        // Update UI for cancelled requests
        setResults(prevResults => {
          const newResults = new Map(prevResults);
          enabledConfigs.forEach(config => {
            newResults.set(config.id, {
              configId: config.id,
              text: 'Generation was cancelled.',
              isLoading: false,
              error: true,
            });
          });
          return newResults;
        });
      } else {
        console.error("API error:", caughtError);
        // Update UI for general fetch/network errors
        setResults(prevResults => {
          const newResults = new Map(prevResults);
          enabledConfigs.forEach(config => {
            newResults.set(config.id, {
              configId: config.id,
              text: requestErrorMessage || getErrorMessage(''),
              isLoading: false,
              error: true,
            });
          });
          return newResults;
        });
      }
    } finally {
      // Clear abort controller and reset generating state
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsGenerating(false);
      }
    }
  }, [configs, inputText, contextText, getAuthToken, updateTokenBalance, resetSession]);

  /**
   * Cancel generation
   */
  const handleCancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  const value: WorkflowContextType = {
    workflows,
    selectedWorkflow,
    configs,
    results,
    selection,
    isGenerating,
    inputText,
    contextText,
    handleCreateWorkflow,
    handleLoadWorkflow,
    handleDeleteWorkflow,
    handleSaveConfig,
    handleAddAssistants,
    handleEditAllAssistants,
    handleRemoveConfig,
    handleToggleAssistant,
    handleCopyConfig,
    setInputText,
    setContextText,
    handleGenerate,
    handleCancel,
  };

  return (
    <WorkflowContext.Provider value={value}>
      {children}
    </WorkflowContext.Provider>
  );
}

/**
 * Hook to use the WorkflowContext
 */
export function useWorkflow() {
  const context = useContext(WorkflowContext);
  if (context === undefined) {
    throw new Error('useWorkflow must be used within a WorkflowProvider');
  }
  return context;
}
