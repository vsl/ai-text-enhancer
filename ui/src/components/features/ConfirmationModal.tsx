"use client";

import { useEffect } from "react";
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
import { formatMessage } from "@/lib/i18n";

/**
 * Props for the ConfirmationModal component
 */
interface ConfirmationModalProps {
  /** Whether the modal is currently open */
  isOpen: boolean;
  /** Callback fired when the modal should close (cancel action) */
  onClose: () => void;
  /** Callback fired when the user confirms the deletion */
  onConfirm: () => void;
  /** Name of the workflow to be deleted */
  workflowName: string;
}

/**
 * ConfirmationModal Component
 * 
 * A modal dialog for confirming workflow deletion.
 * Features:
 * - Fade-in animation on open
 * - Close on Escape key (handled by Radix UI Dialog)
 * - Click overlay to close
 * - Cancel and Delete buttons with appropriate styling
 */
export function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  workflowName,
}: ConfirmationModalProps) {
  const { messages: { workflowModal, shared } } = useLocale();
  const [descriptionBefore, descriptionAfter] = workflowModal.deleteDescription.split("{name}");

  // Handle Escape key (redundant with Radix UI but added for clarity)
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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="sm:max-w-[500px] bg-card border-border"
        aria-describedby="confirm-modal-description"
      >
        <DialogHeader>
          <DialogTitle id="confirm-modal-title" className="text-xl font-semibold">
            {workflowModal.deleteHeading}
          </DialogTitle>
          <DialogDescription id="confirm-modal-description" className="text-base pt-4">
            {descriptionBefore}
            <strong className="text-foreground font-semibold">{formatMessage(workflowModal.quotedName, { name: workflowName })}</strong>
            {descriptionAfter}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-6 gap-3 sm:gap-3">
          <Button
            data-testid="cancel-delete-button"
            onClick={onClose}
            variant="secondary"
            className="bg-muted hover:bg-muted-foreground/20 text-foreground cursor-pointer"
            title={workflowModal.cancelDeletion}
            type="button"
          >
            {shared.cancel}
          </Button>
          <Button
            data-testid="confirm-delete-button"
            onClick={onConfirm}
            className="bg-destructive hover:bg-destructive/90 text-destructive-foreground cursor-pointer"
            title={workflowModal.confirmDeletion}
            type="button"
          >
            {workflowModal.delete}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
