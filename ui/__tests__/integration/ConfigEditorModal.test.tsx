import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigEditorModal } from '@/components/features/ConfigEditorModal';
import { AiConfig } from '@/lib/types';
import { DEFAULT_OPTIONS, TIER_LIMITS } from '@/lib/constants';

// Mock AuthContext before imports
jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({
    profile: null,
    tierLimits: TIER_LIMITS.free,
    getAuthToken: jest.fn().mockResolvedValue('anonymous'),
    resetSession: jest.fn(),
    updateTokenBalance: jest.fn(),
  }),
}));

describe('ConfigEditorModal Integration Tests', () => {
  const mockOnClose = jest.fn();
  const mockOnSave = jest.fn();
  const mockOnAdd = jest.fn(() => true);

  const sampleConfig: AiConfig = {
    id: 1,
    model: 'open-router-free',
    aiRoleId: 'editor',
    options: { ...DEFAULT_OPTIONS },
    enabled: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Modal opening and closing', () => {
    it('should not render when isOpen is false', () => {
      render(
        <ConfigEditorModal
          isOpen={false}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('should render when isOpen is true', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('should display correct title in edit mode', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      expect(screen.getByText('Edit assistant')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'General Assistant' })).toBeInTheDocument();
    });

    it('focuses the dialog title instead of the model select on opening', async () => {
      render(<ConfigEditorModal isOpen onClose={mockOnClose} onSave={mockOnSave} configData={sampleConfig} mode="edit" />);

      await waitFor(() => expect(screen.getByRole('heading', { name: 'General Assistant' })).toHaveFocus());
      expect(screen.getByRole('combobox', { name: /model/i })).not.toHaveFocus();
    });

    it('identifies the multi-model add form', () => {
      render(<ConfigEditorModal mode="add" isOpen onClose={mockOnClose} onAdd={mockOnAdd} configData={sampleConfig} remainingSlots={3} />);
      expect(screen.getByRole('dialog', { name: 'Add assistants' })).toBeVisible();
      expect(screen.getByRole('group', { name: 'Models' })).toBeVisible();
    });
  });

  describe('Form initialization', () => {
    it('should initialize form with provided config data', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i }) as HTMLSelectElement;
      expect(modelSelect.value).toBe('open-router-free');

      const aiRoleSelect = screen.getByRole('combobox', { name: /ai role/i }) as HTMLSelectElement;
      expect(aiRoleSelect.value).toBe('editor');
      expect(Array.from(aiRoleSelect.options).map(option => option.value)).toEqual(['editor', 'email_assistant']);
    });

    it('should reset form when modal reopens with new data', () => {
      const { rerender } = render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const newConfig: AiConfig = {
        ...sampleConfig,
        model: 'open-router-free',
        aiRoleId: 'email_assistant',
      };

      rerender(
        <ConfigEditorModal
          isOpen={false}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={newConfig}
          mode="edit"
        />
      );

      rerender(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={newConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i }) as HTMLSelectElement;
      expect(modelSelect.value).toBe('open-router-free');

      const aiRoleSelect = screen.getByRole('combobox', { name: /ai role/i }) as HTMLSelectElement;
      expect(aiRoleSelect.value).toBe('email_assistant');
    });
  });

  describe('Base Setup section', () => {
    it('should change model selection', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      expect((modelSelect as HTMLSelectElement).value).toBe('openai-gpt-6-luna');
    });

    it('should change AI Role selection', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const aiRoleSelect = screen.getByRole('combobox', { name: /ai role/i });
      await user.selectOptions(aiRoleSelect, 'Professional Email Assistant');

      expect((aiRoleSelect as HTMLSelectElement).value).toBe('email_assistant');
    });
  });

  describe('Actions section - Checkboxes', () => {
    it('saves the Avoid common AI symbols toggle in both states', async () => {
      const user = userEvent.setup();
      render(<ConfigEditorModal isOpen onClose={mockOnClose} onSave={mockOnSave} configData={sampleConfig} mode="edit" />);
      const checkbox = screen.getByRole('checkbox', { name: 'Avoid common AI symbols' }) as HTMLInputElement;
      expect(checkbox).toBeChecked();
      await user.click(checkbox);
      expect(checkbox).not.toBeChecked();
      await user.click(checkbox);
      expect(checkbox).toBeChecked();
      await user.click(checkbox);
      await user.click(screen.getByRole('button', { name: /save/i }));
      expect(mockOnSave).toHaveBeenCalledWith(expect.objectContaining({ options: expect.objectContaining({ avoidCommonAiSymbols: false }) }));
    });

    it('should toggle improve checkbox', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const improveCheckbox = screen.getByRole('checkbox', { name: /improve/i }) as HTMLInputElement;
      const initialState = improveCheckbox.checked;

      await user.click(improveCheckbox);
      expect(improveCheckbox.checked).toBe(!initialState);
    });

    it('should toggle all action checkboxes independently', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const checkboxes = [
        'improve',
        'fix mistakes',
        'format',
        'shorten',
        'lengthen',
        'add emojis',
        'avoid common ai symbols'
      ];

      for (const label of checkboxes) {
        const checkbox = screen.getByRole('checkbox', { name: new RegExp(label, 'i') }) as HTMLInputElement;
        const initialState = checkbox.checked;
        await user.click(checkbox);
        expect(checkbox.checked).toBe(!initialState);
      }
    });
  });

  describe('Mutual exclusivity - Shorten/Lengthen', () => {
    it('should uncheck lengthen when shorten is checked', async () => {
      const user = userEvent.setup();
      
      const configWithLengthen: AiConfig = {
        ...sampleConfig,
        options: { ...sampleConfig.options, lengthen: true, shorten: false },
      };

      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={configWithLengthen}
          mode="edit"
        />
      );

      const shortenCheckbox = screen.getByRole('checkbox', { name: /shorten/i }) as HTMLInputElement;
      const lengthenCheckbox = screen.getByRole('checkbox', { name: /lengthen/i }) as HTMLInputElement;

      expect(lengthenCheckbox.checked).toBe(true);
      expect(shortenCheckbox.checked).toBe(false);

      await user.click(shortenCheckbox);

      expect(shortenCheckbox.checked).toBe(true);
      expect(lengthenCheckbox.checked).toBe(false);
    });

    it('should uncheck shorten when lengthen is checked', async () => {
      const user = userEvent.setup();
      
      const configWithShorten: AiConfig = {
        ...sampleConfig,
        options: { ...sampleConfig.options, shorten: true, lengthen: false },
      };

      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={configWithShorten}
          mode="edit"
        />
      );

      const shortenCheckbox = screen.getByRole('checkbox', { name: /shorten/i }) as HTMLInputElement;
      const lengthenCheckbox = screen.getByRole('checkbox', { name: /lengthen/i }) as HTMLInputElement;

      expect(shortenCheckbox.checked).toBe(true);
      expect(lengthenCheckbox.checked).toBe(false);

      await user.click(lengthenCheckbox);

      expect(lengthenCheckbox.checked).toBe(true);
      expect(shortenCheckbox.checked).toBe(false);
    });

    it('should allow both to be unchecked', async () => {
      const user = userEvent.setup();
      
      const configWithShorten: AiConfig = {
        ...sampleConfig,
        options: { ...sampleConfig.options, shorten: true, lengthen: false },
      };

      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={configWithShorten}
          mode="edit"
        />
      );

      const shortenCheckbox = screen.getByRole('checkbox', { name: /shorten/i }) as HTMLInputElement;
      const lengthenCheckbox = screen.getByRole('checkbox', { name: /lengthen/i }) as HTMLInputElement;

      await user.click(shortenCheckbox);

      expect(shortenCheckbox.checked).toBe(false);
      expect(lengthenCheckbox.checked).toBe(false);
    });
  });

  describe('Style section', () => {
    it('should change formality selection', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const formalitySelect = screen.getByRole('combobox', { name: /formality/i });
      await user.selectOptions(formalitySelect, 'Formal');

      expect((formalitySelect as HTMLSelectElement).value).toBe('Formal');
    });

    it('should change tone selection', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const toneSelect = screen.getByRole('combobox', { name: /tone/i });
      await user.selectOptions(toneSelect, 'Polite');

      expect((toneSelect as HTMLSelectElement).value).toBe('Polite');
    });

    it('shows formality without a decorative emoji', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const formalityLabel = screen.getByText(/formality/i);
      expect(formalityLabel.textContent).not.toContain('😐');
    });

    it('shows tone without a decorative emoji', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const toneLabel = screen.getByText(/tone/i);
      expect(toneLabel.textContent).not.toContain('😎');
    });
  });

  describe('Language section', () => {
    it('should change language level', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const levelSelect = screen.getByRole('combobox', { name: /^level/i });
      await user.selectOptions(levelSelect, 'simple');

      expect((levelSelect as HTMLSelectElement).value).toBe('simple');
    });

    it('should change translate to selection', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const translateSelect = screen.getByRole('combobox', { name: /translate to/i });
      await user.selectOptions(translateSelect, 'es');

      expect((translateSelect as HTMLSelectElement).value).toBe('es');
    });
  });

  describe('Adding models together', () => {
    function renderAdd(remainingSlots = 3) {
      return render(<ConfigEditorModal mode="add" isOpen configData={sampleConfig}
        remainingSlots={remainingSlots} onClose={mockOnClose} onAdd={mockOnAdd} />);
    }

    it('adds one assistant with the template settings in a single click', async () => {
      renderAdd();
      await userEvent.setup().click(screen.getByRole('button', { name: 'Add assistant' }));
      expect(mockOnAdd).toHaveBeenCalledWith([sampleConfig.model], {
        aiRoleId: sampleConfig.aiRoleId, options: sampleConfig.options,
      });
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('applies the same edited settings to all selected models in one save', async () => {
      const user = userEvent.setup();
      renderAdd(2);
      await user.click(screen.getByRole('checkbox', { name: 'GPT-6 Luna' }));
      expect(screen.getByRole('checkbox', { name: 'Claude Haiku 5.5' })).toBeDisabled();
      expect(screen.getByRole('checkbox', { name: 'OpenRouter Free' })).toBeEnabled();
      await user.selectOptions(screen.getByLabelText('AI role'), 'email_assistant');
      await user.selectOptions(screen.getByLabelText('Translate to'), 'pt');
      await user.click(screen.getByRole('button', { name: 'Add 2 assistants' }));
      expect(mockOnAdd).toHaveBeenCalledTimes(1);
      expect(mockOnAdd).toHaveBeenCalledWith([sampleConfig.model, 'openai-gpt-6-luna'], {
        aiRoleId: 'email_assistant', options: { ...sampleConfig.options, translateTo: 'pt' },
      });
    });

    it('allows removing all selected models but requires one to add assistants', async () => {
      const user = userEvent.setup();
      renderAdd();
      await user.click(screen.getByRole('checkbox', { name: 'OpenRouter Free' }));
      expect(screen.getByRole('button', { name: 'Add assistant' })).toBeDisabled();
      await user.click(screen.getByRole('checkbox', { name: 'GPT-6 Luna' }));
      expect(screen.getByRole('button', { name: 'Add assistant' })).toBeEnabled();
    });

    it('lets the user switch directly between models when only one slot is available', async () => {
      const user = userEvent.setup();
      renderAdd(1);
      await user.click(screen.getByRole('radio', { name: 'GPT-6 Luna' }));
      await user.click(screen.getByRole('button', { name: 'Add assistant' }));
      expect(mockOnAdd).toHaveBeenCalledWith(['openai-gpt-6-luna'], expect.anything());
    });

    it('keeps the draft open and reports a rejected add', async () => {
      mockOnAdd.mockReturnValueOnce(false);
      renderAdd();
      await userEvent.setup().click(screen.getByRole('button', { name: 'Add assistant' }));
      expect(mockOnClose).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('could not be added');
      expect(screen.getByRole('checkbox', { name: 'OpenRouter Free' })).toBeChecked();
    });
  });

  describe('Editing all assistants', () => {
    const configs: AiConfig[] = [sampleConfig, {
      ...sampleConfig, id: 2, model: 'openai-gpt-6-luna', enabled: false, aiRoleId: 'email_assistant',
      options: { ...sampleConfig.options, format: true, tone: 'Polite', lengthen: true, translateTo: 'pt' },
    }];
    const onApply = jest.fn();
    const renderBulk = () => render(<ConfigEditorModal mode="bulk" isOpen configs={configs} onClose={mockOnClose} onApply={onApply} />);

    it('shows shared and mixed values and saves only the fields the user changes', async () => {
      const user = userEvent.setup();
      renderBulk();
      expect(screen.queryByLabelText('Model')).toBeNull();
      expect(screen.getByLabelText('Tone')).toHaveDisplayValue('Mixed · keep individual settings');
      expect(screen.getByLabelText('Formality')).toHaveDisplayValue('Neutral');
      expect(screen.getByLabelText('Format')).toBePartiallyChecked();
      const apply = screen.getByRole('button', { name: 'Apply to 2 assistants' });
      expect(apply).toBeDisabled();
      await user.selectOptions(screen.getByLabelText('Tone'), 'Confident');
      await user.selectOptions(screen.getByLabelText('Translate to'), '');
      await user.click(apply);
      expect(onApply).toHaveBeenCalledWith({ options: { tone: 'Confident', translateTo: '' } });
    });

    it('supports enabling, disabling and restoring a mixed action before applying', async () => {
      const user = userEvent.setup();
      renderBulk();
      const format = screen.getByLabelText('Format');
      await user.click(format);
      expect(format).toBeChecked();
      await user.click(format);
      expect(format).not.toBeChecked();
      await user.click(screen.getByRole('button', { name: 'Restore individual settings for Format' }));
      expect(format).toBePartiallyChecked();
      expect(screen.getByRole('button', { name: 'Apply to 2 assistants' })).toBeDisabled();
      await user.selectOptions(screen.getByLabelText('AI role'), 'editor');
      await user.click(screen.getByRole('button', { name: 'Apply to 2 assistants' }));
      expect(onApply).toHaveBeenCalledWith({ aiRoleId: 'editor' });
    });

    it('restores mixed lengths when a change is reverted and clears the opposite direction when applied', async () => {
      const user = userEvent.setup();
      renderBulk();
      const shorten = screen.getByLabelText('Shorten');
      const lengthen = screen.getByLabelText('Lengthen');
      await user.click(shorten);
      expect(lengthen).not.toBeChecked();
      expect(lengthen).not.toBePartiallyChecked();
      await user.click(shorten);
      expect(lengthen).toBePartiallyChecked();
      await user.click(shorten);
      await user.click(screen.getByRole('button', { name: 'Apply to 2 assistants' }));
      expect(onApply).toHaveBeenCalledWith({ options: { shorten: true, lengthen: false } });
    });

    it('discards a bulk change on cancel', async () => {
      const user = userEvent.setup();
      renderBulk();
      await user.selectOptions(screen.getByLabelText('Tone'), 'Empathetic');
      await user.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(onApply).not.toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Save button state - Edit mode', () => {
    it('should disable Save button in edit mode when no changes made', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      expect(saveButton).toBeDisabled();
    });

    it('should enable Save button in edit mode after making changes', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      expect(saveButton).toBeDisabled();

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      expect(saveButton).not.toBeDisabled();
    });

    it('should track dirty state across multiple field changes', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      
      // Make multiple changes
      const improveCheckbox = screen.getByRole('checkbox', { name: /improve/i });
      await user.click(improveCheckbox);

      const formalitySelect = screen.getByRole('combobox', { name: /formality/i });
      await user.selectOptions(formalitySelect, 'Formal');

      expect(saveButton).not.toBeDisabled();
    });

    it('should disable Save button if changes are reverted', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      const modelSelect = screen.getByRole('combobox', { name: /model/i });

      // Change value
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');
      expect(saveButton).not.toBeDisabled();

      // Revert value
      await user.selectOptions(modelSelect, 'open-router-free');
      expect(saveButton).toBeDisabled();
    });
  });

  describe('Save functionality', () => {
    it('should call onSave with updated config when Save is clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);

      expect(mockOnSave).toHaveBeenCalledTimes(1);
      expect(mockOnSave).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'openai-gpt-6-luna',
        })
      );
    });

    it('should call onSave with multiple field changes', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      const aiRoleSelect = screen.getByRole('combobox', { name: /ai role/i });
      await user.selectOptions(aiRoleSelect, 'email_assistant');

      const formatCheckbox = screen.getByRole('checkbox', { name: /format/i });
      await user.click(formatCheckbox);

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);

      expect(mockOnSave).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'openai-gpt-6-luna',
          aiRoleId: 'email_assistant',
          options: expect.objectContaining({
            format: true,
          }),
        })
      );
    });

    it('should preserve unchanged fields when saving', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);

      expect(mockOnSave).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          aiRoleId: 'editor',
          enabled: true,
        })
      );
    });
  });

  describe('Cancel functionality', () => {
    it('should call onClose when Cancel button is clicked', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
      expect(mockOnSave).not.toHaveBeenCalled();
    });

    it('should not save changes when Cancel is clicked', async () => {
      const user = userEvent.setup();
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnSave).not.toHaveBeenCalled();
    });
  });

  describe('Keyboard interactions', () => {
    it('should close modal when Escape key is pressed', async () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      await userEvent.setup().keyboard('{Escape}');

      await waitFor(() => {
        expect(mockOnClose).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('Form sections structure', () => {
    it('should render all form sections', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      expect(screen.getByText('Base setup')).toBeInTheDocument();
      expect(screen.getByText('Actions')).toBeInTheDocument();
      expect(screen.getByText('Writing style')).toBeInTheDocument();
      expect(screen.getByText('Language')).toBeInTheDocument();
    });

    it('should render all action checkboxes', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      expect(screen.getByRole('checkbox', { name: /improve/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /fix mistakes/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /format/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /shorten/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /lengthen/i })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: /add emojis/i })).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA attributes', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-describedby');
    });

    it('should have proper labels for all form fields', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      expect(screen.getByRole('combobox', { name: /model/i })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /ai role/i })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /formality/i })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /tone/i })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /^level/i })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /translate to/i })).toBeInTheDocument();
    });

    it('should have descriptive button titles', () => {
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      expect(cancelButton).toHaveAttribute('title', 'Discard changes and close editor');

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      expect(saveButton.getAttribute('title')).toBeTruthy();
    });
  });

  describe('Complex scenarios', () => {
    it('should handle rapid sequential changes correctly', async () => {
      const user = userEvent.setup();
      
      render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'qwen-qwen3.8-flash');
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      const improveCheckbox = screen.getByRole('checkbox', { name: /improve/i });
      await user.click(improveCheckbox);
      await user.click(improveCheckbox);

      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);

      expect(mockOnSave).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'openai-gpt-6-luna',
          options: expect.objectContaining({
            improve: true, // Back to original state
          }),
        })
      );
    });

    it('should maintain form state during re-renders', async () => {
      const user = userEvent.setup();
      
      const { rerender } = render(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      const modelSelect = screen.getByRole('combobox', { name: /model/i });
      await user.selectOptions(modelSelect, 'openai-gpt-6-luna');

      // Re-render with same props
      rerender(
        <ConfigEditorModal
          isOpen={true}
          onClose={mockOnClose}
          onSave={mockOnSave}
          configData={sampleConfig}
          mode="edit"
        />
      );

      expect((modelSelect as HTMLSelectElement).value).toBe('openai-gpt-6-luna');
    });
  });
});
