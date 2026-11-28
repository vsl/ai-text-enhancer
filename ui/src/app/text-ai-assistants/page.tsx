'use client';

import React, { useState, useEffect, useRef } from 'react';
import { WorkflowProvider, useWorkflow } from '@/context/WorkflowContext';
import { InfoTooltip } from '@/components/features/InfoTooltip';
import { ConfirmationModal } from '@/components/features/ConfirmationModal';
import { CreateWorkflowModal } from '@/components/features/CreateWorkflowModal';
import { ConfigEditorModal } from '@/components/features/ConfigEditorModal';
import { CharacterCounter } from '@/components/features/CharacterCounter';
import { AssistantCard } from '@/components/features/AssistantCard';
import { ConfigSummaryTags } from '@/components/features/ConfigSummaryTags';
import { Button } from '@/components/ui/button';
import { AiConfig, type Result } from '@/lib/types';
import { orderConfigsForDisplay } from '@/lib/result-order';
import { TOOLTIP_TEXTS, DEFAULT_OPTIONS, DEFAULT_WORKFLOW_NAMES, AVAILABLE_MODELS, getAiRoleLabel } from '@/lib/constants';
import { useAuth } from '@/context/AuthContext';
import { Layers2, Plus, SlidersHorizontal, Sparkles } from 'lucide-react';

type Editor = { mode: 'add' | 'edit'; config: AiConfig } | { mode: 'bulk' };

/**
 * Main application page component
 * Implements the two-column layout with input section and workflow management
 */
function TextAIAssistantsContent() {
  // Access workflow context using the provided hook
  const {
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
  } = useWorkflow();

  const { tierLimits, profile } = useAuth();

  const displayedConfigs = orderConfigsForDisplay(configs, results, selection);
  const hasResults = results.size > 0;
  const selectedResultId = selection?.status === 'success' ? selection.selectedResultId : undefined;
  const selectedResult = selectedResultId ? results.get(Number(selectedResultId)) : undefined;
  const featuredResultId = selection?.status === 'success' && selectedResult
    && !selectedResult.error && !selectedResult.isLoading
    && selection.scores?.[selection.selectedResultId] !== undefined
    ? selection.selectedResultId : undefined;
  const workflowSubtitle = selectedWorkflow === 'Quick Fix'
    ? 'Clean up and improve everyday text'
    : selectedWorkflow === 'Formal Email'
      ? 'Create polished email responses'
      : 'Compare versions of your text across AI models';

  const remainingSlots = Math.max(0, tierLimits.maxBatchSize - configs.length);
  const enabledCount = configs.filter(config => config.enabled).length;
  const sharedConfig = configs.length > 1 && configs.every(config =>
    config.aiRoleId === configs[0].aiRoleId &&
    Object.keys(DEFAULT_OPTIONS).every(key => config.options[key] === configs[0].options[key])
  ) ? configs[0] : undefined;

  // Local UI state
  const [isInputHighlighted, setIsInputHighlighted] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [workflowToDelete, setWorkflowToDelete] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const editorOpener = useRef<HTMLElement | null>(null);
  const editAllButton = useRef<HTMLButtonElement>(null);
  const [isCreateWorkflowModalOpen, setIsCreateWorkflowModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [pickedResult, setPickedResult] = useState<Result | null>(null);

  // Modal handlers
  const rememberEditorOpener = (cardId?: number) => {
    const active = document.activeElement;
    editorOpener.current = cardId !== undefined && !(active instanceof HTMLButtonElement)
      ? document.getElementById(`assistant-menu-${cardId}`)
      : active instanceof HTMLElement ? active : null;
  };

  const restoreEditorFocus = () => {
    const opener = editorOpener.current;
    if (opener?.isConnected && !opener.matches(':disabled')) opener.focus();
    else editAllButton.current?.focus();
  };

  const handleOpenAddModal = (source?: AiConfig) => {
    if (remainingSlots === 0) return;
    rememberEditorOpener(source?.id);
    const template = source ?? configs[0];
    const models = AVAILABLE_MODELS.filter(model => tierLimits.availableModels.includes(model));
    const nextModel = models.find(model => !configs.some(config => config.model === model));
    setEditor({ mode: 'add', config: {
      id: 0,
      model: nextModel ?? models[0],
      aiRoleId: template?.aiRoleId ?? 'editor',
      options: { ...(template?.options ?? DEFAULT_OPTIONS) },
      enabled: true,
    } });
  };

  const handleOpenEditModal = (id: number) => {
    const config = configs.find((c) => c.id === id);
    if (config) {
      rememberEditorOpener(id);
      setEditor({ mode: 'edit', config });
    }
  };

  useEffect(() => { setEditor(null); }, [selectedWorkflow]);

  const handleConfirmDeleteWorkflow = () => {
    if (workflowToDelete) {
      handleDeleteWorkflow(workflowToDelete);
      setIsDeleteModalOpen(false);
      setWorkflowToDelete(null);
    }
  };

  // Copy to clipboard with visual feedback
  const copyToClipboard = (text: string, configId: number) => {
    navigator.clipboard.writeText(text)
      .then(() => {
        setCopiedId(configId);
        setTimeout(() => setCopiedId(null), 2000);
      })
      .catch((err) => console.error('Failed to copy: ', err));
  };

  // Improve this version feature
  const handleImproveThisVersion = (text: string) => {
    setInputText(text);
    document.getElementById('inputText')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setIsInputHighlighted(true);
    setTimeout(() => {
      setIsInputHighlighted(false);
    }, 1500);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+Enter or Ctrl+Enter to enhance text
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (isGenerating || editor || isCreateWorkflowModalOpen || isDeleteModalOpen) return;
        e.preventDefault();
        if (
          inputText.trim() &&
          configs.some((c) => c.enabled) &&
          inputText.length <= tierLimits.maxTextLength &&
          contextText.length <= tierLimits.maxContextLength
        ) {
          handleGenerate();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inputText, contextText, configs, tierLimits, handleGenerate, isGenerating, editor, isCreateWorkflowModalOpen, isDeleteModalOpen]);

  const editorControls = {
    isOpen: true,
    onClose: () => setEditor(null),
    onRestoreFocus: restoreEditorFocus,
  };

  return (
    <div className="content-grid flex flex-col flex-grow py-10 md:py-12">
      {/* Modals */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDeleteWorkflow}
        workflowName={workflowToDelete || ''}
      />
      {editor?.mode === 'add' && (
        <ConfigEditorModal {...editorControls} mode="add" configData={editor.config} remainingSlots={remainingSlots} onAdd={handleAddAssistants} />
      )}
      {editor?.mode === 'edit' && (
        <ConfigEditorModal {...editorControls} mode="edit" configData={editor.config} onSave={handleSaveConfig} />
      )}
      {editor?.mode === 'bulk' && (
        <ConfigEditorModal {...editorControls} mode="bulk" configs={configs} onApply={handleEditAllAssistants} />
      )}
      <CreateWorkflowModal
        isOpen={isCreateWorkflowModalOpen}
        onClose={() => setIsCreateWorkflowModalOpen(false)}
        onCreate={handleCreateWorkflow}
        existingWorkflowNames={workflows.map((w) => w.name)}
      />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">{selectedWorkflow || 'AI Text Enhancer'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{workflowSubtitle}</p>
        </div>
        {profile && (
          <div className="text-left md:text-right" aria-label="Weekly demo allowance">
            <p className="text-sm font-medium tabular-nums">{profile.tokens_available.toLocaleString()} tokens left</p>
            <p className="mt-1 text-xs text-tertiary">resets Monday 00:00 UTC</p>
          </div>
        )}
      </div>

      {/* Workflow Tabs */}
      <ul
        className="mb-6 flex list-none items-center gap-2 overflow-x-auto border-b border-border pb-3"
        role="tablist"
        aria-label="AI Workflows"
      >
        {workflows.map((workflow) => (
          <li key={workflow.name} role="presentation">
            <div
              id={`tab-${workflow.name.toLowerCase().replace(/\s+/g, '-')}`}
              data-testid={`workflow-tab-${workflow.name.toLowerCase().replace(/\s+/g, '-')}`}
              className={`relative flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                selectedWorkflow === workflow.name
                  ? 'border-violet-border bg-violet-surface font-medium text-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-surface-hover hover:text-foreground'
              }`}
              onClick={() => handleLoadWorkflow(workflow.name)}
              role="tab"
              aria-selected={selectedWorkflow === workflow.name}
              aria-controls={`panel-${workflow.name.toLowerCase().replace(/\s+/g, '-')}`}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleLoadWorkflow(workflow.name);
                }
              }}
            >
              <span className="workflow-name">{workflow.name}</span>
              {!DEFAULT_WORKFLOW_NAMES.includes(workflow.name) && (
                <button
                  data-testid={`delete-workflow-${workflow.name.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setWorkflowToDelete(workflow.name);
                    setIsDeleteModalOpen(true);
                  }}
                  className="inline-flex size-5 items-center justify-center rounded text-base leading-none text-muted-foreground hover:bg-destructive hover:text-white"
                  aria-label={`Delete workflow ${workflow.name}`}
                  title="Delete workflow"
                >
                  &times;
                </button>
              )}
            </div>
          </li>
        ))}
        <li role="presentation">
          <button
            data-testid="create-workflow-button"
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-dashed border-border-strong px-3 py-2 text-sm text-muted-foreground hover:border-primary hover:text-foreground"
            onClick={() => setIsCreateWorkflowModalOpen(true)}
            title="Create a new workflow"
          >
            <Plus className="size-4" aria-hidden="true" /> New workflow
          </button>
        </li>
      </ul>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(320px,360px)_minmax(0,1fr)] xl:grid-cols-[minmax(340px,380px)_minmax(0,1fr)]">
        {/* Left Column - Input & Configuration */}
        <aside
          className="flex w-full flex-col gap-6 rounded-2xl border border-border-strong bg-card p-5 sm:p-6 lg:sticky lg:top-6"
          aria-labelledby="input-heading"
        >
          <h2 id="input-heading" className="sr-only">
            Input and Controls
          </h2>

          <div id="setup-panel" className="flex flex-col gap-5">
            {/* Your Text Input */}
            <div className="flex flex-col">
              <label htmlFor="inputText" className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
                Your text <InfoTooltip text={TOOLTIP_TEXTS.yourText} />
              </label>
              <textarea
                id="inputText"
                data-testid="input-text"
                className={`min-h-[168px] w-full resize-y rounded-xl border bg-input p-3 text-sm leading-6 text-foreground placeholder:text-tertiary focus:border-primary focus:outline-none ${
                  isInputHighlighted
                    ? 'border-primary'
                    : 'border-border'
                }`}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Write or paste your text here..."
                aria-required="true"
              />
              <CharacterCounter
                currentLength={inputText.length}
                maxLength={tierLimits.maxTextLength}
                label="Your Text"
              />
            </div>

            {/* Context Input */}
            <div className="flex flex-col">
              <label htmlFor="contextText" className="mb-1 flex items-center gap-2 text-sm font-medium text-foreground">
                Context <InfoTooltip text={TOOLTIP_TEXTS.context} />
              </label>
              <p className="mb-2 text-xs leading-5 text-tertiary">Optional supporting text, email thread, or background</p>
              <textarea
                id="contextText"
                data-testid="context-text"
                className="min-h-[146px] w-full resize-y rounded-xl border border-border bg-input p-3 text-sm leading-6 text-foreground placeholder:text-tertiary focus:border-primary focus:outline-none"
                value={contextText}
                onChange={(e) => setContextText(e.target.value)}
                placeholder="Provide any relevant context here..."
              />
              <CharacterCounter
                currentLength={contextText.length}
                maxLength={tierLimits.maxContextLength}
                label="Context"
              />
            </div>
          </div>

          {/* Primary Action Button */}
          {isGenerating ? (
            <button
              data-testid="cancel-button"
              onClick={handleCancel}
              className="w-full rounded-lg bg-destructive p-3 text-sm font-semibold text-white transition-colors hover:bg-destructive/90"
              title="Stop generation"
            >
              Cancel Generation
            </button>
          ) : (
            <>
              {(inputText.length > tierLimits.maxTextLength || contextText.length > tierLimits.maxContextLength) && (
                <p className="text-destructive text-sm text-center mb-2">
                  {inputText.length > tierLimits.maxTextLength
                    ? `Text exceeds maximum length (${tierLimits.maxTextLength} characters)`
                    : `Context exceeds maximum length (${tierLimits.maxContextLength} characters)`}
                </p>
              )}
              <button
                data-testid="enhance-button"
                onClick={handleGenerate}
                disabled={
                  !inputText.trim() ||
                  !configs.some((c) => c.enabled) ||
                  inputText.length > tierLimits.maxTextLength ||
                  contextText.length > tierLimits.maxContextLength
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                title="Process text with the current assistants"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                {enabledCount > 1 ? `Generate ${enabledCount} versions` : 'Enhance text'}
              </button>
              {configs.length > 0 && enabledCount === 0 ? (
                <p className="text-center text-xs text-muted-foreground">Enable an assistant to generate a version.</p>
              ) : <p className="mt-2 text-center text-xs text-tertiary">
                Press <kbd className="rounded border border-border bg-surface px-1 py-0.5">⌘</kbd> + <kbd className="rounded border border-border bg-surface px-1 py-0.5">Enter</kbd> to enhance
              </p>}
            </>
          )}
        </aside>

        {/* Right Column - Workflows & Results */}
        <section className="min-w-0 w-full">
          {/* Tab Content - Assistant Cards */}
          <div
            className="tab-content"
            role="tabpanel"
            aria-labelledby={`tab-${selectedWorkflow.toLowerCase().replace(/\s+/g, '-')}`}
            id={`panel-${selectedWorkflow.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Assistants</h2>
                <p className="mt-0.5 text-xs text-muted-foreground" role="status">
                  {enabledCount} of {configs.length} enabled
                  {remainingSlots === 0 && ` · Maximum of ${tierLimits.maxBatchSize} assistants reached`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  ref={editAllButton}
                  variant="outline"
                  data-testid="edit-all-assistants"
                  disabled={configs.length === 0}
                  onClick={() => {
                    rememberEditorOpener();
                    setEditor({ mode: 'bulk' });
                  }}
                >
                  <SlidersHorizontal aria-hidden="true" /> Edit all
                </Button>
                <Button
                  data-testid="add-assistant-button"
                  variant="outline"
                  className="border-violet-border bg-violet-surface hover:bg-violet-surface/70"
                  disabled={remainingSlots === 0}
                  onClick={() => handleOpenAddModal()}
                  title={remainingSlots === 0 ? `Maximum of ${tierLimits.maxBatchSize} assistants reached` : 'Choose models for a shared configuration'}
                >
                  <Plus aria-hidden="true" /> Add assistants
                </Button>
              </div>
            </div>
            {sharedConfig && (
              <div className="mb-4 rounded-xl border border-border bg-card px-4 py-3">
                <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <Layers2 className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="font-semibold">Shared settings</span>
                  <span className="text-muted-foreground">{getAiRoleLabel(sharedConfig.aiRoleId)}</span>
                </div>
                <ConfigSummaryTags options={sharedConfig.options} />
              </div>
            )}
            {configs.length === 0 && (
              <p className="rounded-xl border border-dashed border-border-strong p-5 text-sm text-muted-foreground">
                Add assistants to choose which models will generate your versions.
              </p>
            )}
            {hasResults && (
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-base font-semibold">Compare versions</h2>
                {selection?.status === 'unavailable' && (
                  <span className="text-xs text-muted-foreground">Jev’s recommendation is unavailable for this run.</span>
                )}
              </div>
            )}
            <ul className={`grid list-none gap-4 ${hasResults ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'}`} aria-label="Current AI Assistants">
              {displayedConfigs.map((config) => (
                <AssistantCard
                  key={config.id}
                  config={config}
                  result={results.get(config.id)}
                  onToggle={handleToggleAssistant}
                  onEdit={handleOpenEditModal}
                  onAddModels={handleOpenAddModal}
                  hideSettings={Boolean(sharedConfig)}
                  canDuplicate={remainingSlots > 0}
                  onCopy={handleCopyConfig}
                  onRemove={handleRemoveConfig}
                  onCopyResult={copyToClipboard}
                  onImproveVersion={handleImproveThisVersion}
                  copiedId={copiedId}
                  picked={pickedResult !== null && pickedResult === results.get(config.id)}
                  onPick={setPickedResult}
                  jevSelection={selection?.status === 'success' ? selection : undefined}
                  featured={featuredResultId === config.id.toString()}
                />
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * Main page export wrapped with WorkflowProvider
 */
export default function TextAIAssistantsPage() {
  return (
    <WorkflowProvider>
      <TextAIAssistantsContent />
    </WorkflowProvider>
  );
}
