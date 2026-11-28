"use client";

import { useEffect, useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/context/LocaleContext";

/**
 * Props for the CreateWorkflowModal component
 */
interface CreateWorkflowModalProps {
  /** Whether the modal is currently open */
  isOpen: boolean;
  /** Callback fired when the modal should close */
  onClose: () => void;
  /** Callback fired when a new workflow is created with the workflow name */
  onCreate: (name: string) => void;
  /** Array of existing workflow names for duplicate validation */
  existingWorkflowNames: string[];
}

/**
 * CreateWorkflowModal Component
 * 
 * A modal dialog for creating new workflows with validation.
 * Features:
 * - Auto-focus input field on open
 * - Real-time validation (empty name, duplicate check - case-insensitive)
 * - Error message display
 * - Create button disabled when validation fails
 * - Fade-in animation on open
 * - Close on Escape key
 */
export function CreateWorkflowModal({
  isOpen,
  onClose,
  onCreate,
  existingWorkflowNames,
}: CreateWorkflowModalProps) {
  const { messages: { workflowModal, shared } } = useLocale();
  const [name, setName] = useState("");
  const [error, setError] = useState<"empty" | "duplicate">();
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setName("");
      setError(undefined);
      // Auto-focus the input with a slight delay to ensure modal is rendered
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  // Validate workflow name on change
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);

    if (!newName.trim()) {
      setError("empty");
    } else if (
      existingWorkflowNames.some(
        (existing) => existing.toLowerCase() === newName.trim().toLowerCase()
      )
    ) {
      setError("duplicate");
    } else {
      setError(undefined);
    }
  };

  // Handle Create button click
  const handleCreateClick = () => {
    const trimmedName = name.trim();
    if (!error && trimmedName) {
      onCreate(trimmedName);
      onClose();
    }
  };

  // Handle Escape key
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener("keydown", handleEsc);
    }

    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  // Handle Enter key to submit
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !error && name.trim()) {
      handleCreateClick();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="sm:max-w-[500px] bg-card border-border"
        aria-describedby="create-modal-description"
      >
        <DialogHeader>
          <DialogTitle id="create-modal-title" className="text-xl font-semibold">
            {workflowModal.createHeading}
          </DialogTitle>
          <DialogDescription id="create-modal-description" className="text-sm leading-6 text-muted-foreground">
            {workflowModal.createDescription}
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-4">
          <div className="space-y-2">
            <label
              htmlFor="newWorkflowName"
              className="text-sm font-medium flex items-center gap-2"
            >
              {workflowModal.name}
            </label>
            <input
              ref={inputRef}
              type="text"
              id="newWorkflowName"
              data-testid="workflow-name-input"
              value={name}
              onChange={handleNameChange}
              onKeyDown={handleKeyDown}
              placeholder={workflowModal.namePlaceholder}
              aria-describedby="workflow-name-error"
              autoFocus
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors"
            />
            {error && (
              <p id="workflow-name-error" className="text-destructive text-sm min-h-[1.2rem] mt-1">
                {workflowModal[error]}
              </p>
            )}
            {!error && (
              <div className="min-h-[1.2rem]" />
            )}
          </div>
        </div>

        <DialogFooter className="gap-3 sm:gap-3">
          <Button
            data-testid="cancel-workflow-button"
            onClick={onClose}
            variant="secondary"
            className="bg-muted hover:bg-muted-foreground/20 text-foreground cursor-pointer"
            title={workflowModal.cancelCreation}
            type="button"
          >
            {shared.cancel}
          </Button>
          <Button
            data-testid="create-workflow-submit"
            onClick={handleCreateClick}
            disabled={!!error || !name.trim()}
            className="bg-primary hover:bg-primary-hover disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed cursor-pointer"
            title={error || !name.trim() ? workflowModal.invalid : workflowModal.createTitle}
            type="button"
          >
            {workflowModal.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
