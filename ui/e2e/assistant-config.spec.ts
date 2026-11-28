import { test, expect } from '@playwright/test';
import { DEFAULT_WORKFLOWS } from '../src/lib/constants';

test.describe('Assistant Configuration', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the text AI assistants page
    await page.goto(process.env.E2E_STATIC_EXPORT ? '/text-ai-assistants.html' : '/text-ai-assistants');
    
    // Wait for the page to load
    await page.waitForLoadState('networkidle');
  });

  test('should open add assistant modal', async ({ page }) => {
    // Click Add Assistant button
    await page.getByTestId('add-assistant-button').click();
    
    // Modal should open
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Add assistants' })).toBeVisible();
  });

  test('adds two models with the same settings, then edits one setting across the workflow', async ({ page }) => {
    const cards = page.locator('[data-testid^="assistant-card-"]');
    await expect(cards).toHaveCount(3);
    await page.getByTestId('add-assistant-button').click();
    const dialog = page.getByRole('dialog');
    const models = dialog.getByRole('group', { name: 'Models' });
    await models.locator('input:checked').uncheck();
    await models.getByLabel('GPT-6 Luna').check();
    await models.getByLabel('Claude Haiku 5.5').check();
    await dialog.getByRole('combobox', { name: 'AI role', exact: true }).selectOption('email_assistant');
    await dialog.getByRole('combobox', { name: 'Tone', exact: true }).selectOption('Cheerful');
    await dialog.getByRole('button', { name: 'Add 2 assistants' }).click();
    await expect(cards).toHaveCount(5);
    const emails = cards.filter({ hasText: 'Professional Email Assistant' });
    await expect(emails).toHaveCount(2);
    await expect(emails.getByRole('heading', { name: 'GPT-6 Luna' })).toBeVisible();
    await expect(emails.getByRole('heading', { name: 'Claude Haiku 5.5' })).toBeVisible();
    await expect(emails.getByText('Cheerful')).toHaveCount(2);

    await page.getByRole('button', { name: 'Edit all', exact: true }).click();
    await expect(dialog.getByRole('combobox', { name: 'Tone', exact: true }).locator('option:checked')).toHaveText('Mixed · keep individual settings');
    await dialog.getByRole('combobox', { name: 'Translate to', exact: true }).selectOption('pt');
    await dialog.getByRole('button', { name: 'Apply to 5 assistants' }).click();
    await page.reload();
    await expect(cards.getByText('→ European Portuguese')).toHaveCount(5);
    await expect(emails.getByText('Cheerful')).toHaveCount(2);
  });

  test('should cancel adding new assistant', async ({ page }) => {
    // Click Add Assistant
    await page.getByTestId('add-assistant-button').click();
    
    // Make some changes
    await page.getByRole('checkbox', { name: 'OpenRouter Free' }).check();
    
    // Click Cancel
    await page.getByRole('button', { name: 'Cancel' }).click();
    
    // Modal should close
    await expect(page.getByRole('dialog')).not.toBeVisible();
    
    // Changes should not be saved.
  });

  test('should edit existing assistant', async ({ page }) => {
    // Get the first assistant card
    const firstCard = page.locator('[data-testid^="assistant-card-"]').first();
    const configId = await firstCard.getAttribute('data-testid').then(id => id?.split('-').pop());
    
    // Open kebab menu
    await page.getByTestId(`kebab-menu-${configId}`).click();
    
    // Click Edit Assistant
    await page.getByTestId(`edit-assistant-${configId}`).click();
    
    // Modal should open with the selected role in its heading
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByText('Edit assistant', { exact: true })).toBeVisible();
    
    // Change tone
    await page.locator('select[name="tone"]').selectOption('Cheerful');
    
    // Save changes
    await page.getByRole('button', { name: 'Save' }).click();
    
    // Modal should close
    await expect(page.getByRole('dialog')).not.toBeVisible();
    
    // Verify changes reflected in summary tags
    await expect(firstCard.getByText('Cheerful')).toBeVisible();
  });

  test('should duplicate existing assistant', async ({ page }) => {
    // Count initial assistants
    const initialCount = await page.locator('[data-testid^="assistant-card-"]').count();
    
    // Get the first assistant card
    const firstCard = page.locator('[data-testid^="assistant-card-"]').first();
    const configId = await firstCard.getAttribute('data-testid').then(id => id?.split('-').pop());
    
    // Open kebab menu
    await page.getByTestId(`kebab-menu-${configId}`).click();
    
    // Click Duplicate Assistant
    await page.getByTestId(`duplicate-assistant-${configId}`).click();
    
    // Wait a moment for state update
    await page.waitForTimeout(500);
    
    // Verify assistant count increased by 1
    const newCount = await page.locator('[data-testid^="assistant-card-"]').count();
    expect(newCount).toBe(initialCount + 1);
  });

  test('should toggle assistant enabled/disabled', async ({ page }) => {
    // Get the first assistant card
    const firstCard = page.locator('[data-testid^="assistant-card-"]').first();
    const cardTestId = await firstCard.getAttribute('data-testid');
    const configId = cardTestId?.split('-').pop();
    
    // Get initial opacity (enabled should be 100%, disabled should be 60%)
    const initialOpacity = await firstCard.evaluate((el) => window.getComputedStyle(el).opacity);
    
    // Find and click the toggle switch label (the visible element)
    const toggleLabel = firstCard.locator(`label[for="toggle-${configId}"]`);
    await toggleLabel.click();
    
    // Wait for animation
    await page.waitForTimeout(300);
    
    // Verify opacity changed
    const newOpacity = await firstCard.evaluate((el) => window.getComputedStyle(el).opacity);
    expect(newOpacity).not.toBe(initialOpacity);
    
    // Toggle back
    await toggleLabel.click();
    await page.waitForTimeout(300);

    // Opacity should return to initial (allow for small floating point differences from transitions)
    const finalOpacity = await firstCard.evaluate((el) => window.getComputedStyle(el).opacity);
    const initialOpacityNum = parseFloat(initialOpacity);
    const finalOpacityNum = parseFloat(finalOpacity);
    expect(Math.abs(finalOpacityNum - initialOpacityNum)).toBeLessThan(0.01);
  });

  test('should remove assistant', async ({ page }) => {
    // Add a new assistant first (so we don't remove defaults)
    await page.getByTestId('add-assistant-button').click();
    await page.waitForTimeout(300);
    await page.getByRole('dialog').getByRole('button', { name: 'Add assistant', exact: true }).click();
    
    // Wait for modal to close and state to update
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await page.waitForTimeout(500);
    
    // Count assistants
    const initialCount = await page.locator('[data-testid^="assistant-card-"]').count();
    
    // Get the last assistant card (the one we just added)
    const lastCard = page.locator('[data-testid^="assistant-card-"]').last();
    const cardTestId = await lastCard.getAttribute('data-testid');
    const configId = cardTestId?.split('-').pop();
    
    // Open kebab menu
    const kebabButton = page.getByTestId(`kebab-menu-${configId}`);
    await kebabButton.click({ force: true });
    await page.waitForTimeout(200);
    
    // Click Remove Assistant
    await page.getByTestId(`remove-assistant-${configId}`).click();
    
    // Wait for state update
    await page.waitForTimeout(500);
    
    // Verify assistant count decreased by 1
    const newCount = await page.locator('[data-testid^="assistant-card-"]').count();
    expect(newCount).toBe(initialCount - 1);
  });

  test('should enforce mutual exclusivity of shorten/lengthen options', async ({ page }) => {
    // Open add assistant modal
    await page.getByTestId('add-assistant-button').click();
    
    // Check "shorten" option
    const shortenCheckbox = page.locator('input[name="shorten"]');
    await shortenCheckbox.check();
    await expect(shortenCheckbox).toBeChecked();
    
    // Now check "lengthen" option
    const lengthenCheckbox = page.locator('input[name="lengthen"]');
    await lengthenCheckbox.check();
    await expect(lengthenCheckbox).toBeChecked();
    
    // "shorten" should now be unchecked
    await expect(shortenCheckbox).not.toBeChecked();
    
    // Now check "shorten" again
    await shortenCheckbox.check();
    await expect(shortenCheckbox).toBeChecked();
    
    // "lengthen" should be unchecked
    await expect(lengthenCheckbox).not.toBeChecked();
  });

  test('should display config summary tags correctly', async ({ page }) => {
    // Open add assistant modal
    await page.getByTestId('add-assistant-button').click();
    
    // Configure assistant with specific options
    await page.locator('input[name="improve"]').check();
    await page.locator('input[name="addEmojis"]').check();
    await page.locator('select[name="formality"]').selectOption('Formal');
    await page.locator('select[name="tone"]').selectOption('Confident');
    
    // Save
    await page.getByRole('dialog').getByRole('button', { name: 'Add assistant', exact: true }).click();
    
    // Wait for modal to close
    await expect(page.getByRole('dialog')).not.toBeVisible();
    
    // Get the last assistant card (the one we just added)
    const lastCard = page.locator('[data-testid^="assistant-card-"]').last();
    
    // Verify summary tags are displayed
    await expect(lastCard.locator('text=Improve')).toBeVisible();
    await expect(lastCard.getByText('Add emojis')).toBeVisible();
    await expect(lastCard.getByText('Formal')).toBeVisible();
    await expect(lastCard.getByText('Confident')).toBeVisible();
  });

  test('should enable save button only when changes are made', async ({ page }) => {
    // Get the first assistant card
    const firstCard = page.locator('[data-testid^="assistant-card-"]').first();
    const configId = await firstCard.getAttribute('data-testid').then(id => id?.split('-').pop());
    
    // Open edit modal
    await page.getByTestId(`kebab-menu-${configId}`).click();
    await page.getByTestId(`edit-assistant-${configId}`).click();
    
    // Save button should be disabled initially (no changes)
    const saveButton = page.getByRole('button', { name: 'Save' });
    await expect(saveButton).toBeDisabled();
    
    // Make a change
    await page.locator('select[name="tone"]').selectOption('Engaging');
    
    // Save button should now be enabled
    await expect(saveButton).toBeEnabled();
  });

  test('should close modal on Escape key', async ({ page }) => {
    // Open add assistant modal
    await page.getByTestId('add-assistant-button').click();
    
    // Modal should be visible
    await expect(page.getByRole('dialog')).toBeVisible();
    
    // Press Escape
    await page.keyboard.press('Escape');
    
    // Modal should close
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  test('should handle translation language selection', async ({ page }) => {
    // Open add assistant modal
    await page.getByTestId('add-assistant-button').click();

    // Select translation language (using language code, not name)
    const translateSelect = page.locator('select[name="translateTo"]');
    await translateSelect.selectOption('es');

    // Verify it's selected (value is the language code)
    await expect(translateSelect).toHaveValue('es');
    
    // Language level should become relevant
    const languageLevelSelect = page.locator('select[name="languageLevel"]');
    await languageLevelSelect.selectOption('intermediate');
    
    // Verify it's selected
    await expect(languageLevelSelect).toHaveValue('intermediate');
    
    // Save
    await page.getByRole('dialog').getByRole('button', { name: 'Add assistant', exact: true }).click();
    
    // Verify translation tag appears in summary
    const lastCard = page.locator('[data-testid^="assistant-card-"]').last();
    await expect(lastCard.locator('text=→ Spanish')).toBeVisible();
    await expect(lastCard.locator('text=Intermediate')).toBeVisible();
  });

  test('should persist assistant configurations across page reloads', async ({ page }) => {
    // Add a new assistant with specific config
    await page.getByTestId('add-assistant-button').click();
    await page.locator('select[name="aiRoleId"]').selectOption('email_assistant');
    await page.locator('input[name="improve"]').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Add assistant', exact: true }).click();
    
    // Wait for save
    await page.waitForTimeout(500);
    
    // Verify assistant exists
    await expect(page.locator('text=Professional Email Assistant').first()).toBeVisible();
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Assistant should still be there
    await expect(page.locator('text=Professional Email Assistant').first()).toBeVisible();
  });

  test('keeps a newly added assistant after migrating an older saved workflow', async ({ page }) => {
    await page.evaluate((defaults) => {
      const workflows = structuredClone(defaults);
      for (const workflow of workflows) {
        for (const config of workflow.configs) delete (config.options as Partial<typeof config.options>).avoidCommonAiSymbols;
      }
      localStorage.setItem('aiTextEnhancerWorkflows', JSON.stringify(workflows));
    }, DEFAULT_WORKFLOWS);
    await page.reload();
    await expect(page.getByTestId('assistant-card-1')).toBeVisible();

    await page.getByTestId('add-assistant-button').click();
    await page.locator('select[name="aiRoleId"]').selectOption('email_assistant');
    await page.getByRole('dialog').getByRole('button', { name: 'Add assistant', exact: true }).click();
    await expect(page.locator('[data-testid^="assistant-card-"]')).toHaveCount(4);
    await expect(page.getByText('Professional Email Assistant', { exact: true })).toBeVisible();

    await page.getByTestId('workflow-tab-formal-email').click();
    await page.getByTestId('workflow-tab-quick-fix').click();
    await expect(page.locator('[data-testid^="assistant-card-"]')).toHaveCount(4);

    await page.reload();
    await expect(page.locator('[data-testid^="assistant-card-"]')).toHaveCount(4);
    await expect(page.getByText('Professional Email Assistant', { exact: true })).toBeVisible();
  });
});
