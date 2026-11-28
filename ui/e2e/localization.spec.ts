import { test, expect, type Page } from '@playwright/test';

const languageButton = (page: Page) => page.getByRole('banner').getByRole('button', {
  name: /^(Interface language|Мова інтерфейсу|Idioma da interface)/,
});

async function chooseLanguage(page: Page, language: string) {
  await languageButton(page).click();
  await page.getByRole('menuitemradio', { name: language, exact: true }).click();
}

test('switches all three languages across both routes and restores the preference', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Stop repeating the same instructions to AI.' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('link', { name: 'App', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Quick Fix' })).toBeVisible();
  await page.getByRole('link', { name: 'Home', exact: true }).click();

  await languageButton(page).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'English' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Українська' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(languageButton(page)).toBeFocused();
  const ukrainianHeading = page.getByRole('heading', { name: 'Не повторюйте ті самі інструкції для ШІ.' });
  await expect(ukrainianHeading).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page).toHaveURL('/');
  expect(await ukrainianHeading.evaluate(async element => {
    const style = getComputedStyle(element);
    const fonts = await document.fonts.load(`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, 'Українська їєґ');
    return fonts.some(font => font.status === 'loaded');
  })).toBe(true);

  await page.getByRole('link', { name: 'Застосунок' }).click();
  await expect(page).toHaveURL('/text-ai-assistants');
  await expect(page.getByRole('heading', { name: 'Швидке редагування' })).toBeVisible();
  await expect(page.getByTestId('enhance-button')).toHaveText('Створити 3 варіанти');
  await expect(page.getByTestId('input-text')).toHaveAttribute('placeholder', 'Напишіть або вставте свій текст…');

  await chooseLanguage(page, 'Português (Portugal)');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-PT');
  await expect(page.getByRole('heading', { name: 'Correção rápida' })).toBeVisible();
  await expect(page.getByTestId('create-workflow-button')).toHaveText('Novo fluxo de trabalho');
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(320);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Correção rápida' })).toBeVisible();

  await page.getByRole('link', { name: 'Início' }).click();
  await expect(page.getByRole('heading', { name: 'Deixe de repetir as mesmas instruções à IA.' })).toBeVisible();
  expect(await page.locator('html').evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(320);
  await chooseLanguage(page, 'English');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('falls back to English with an unsupported saved locale', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('aiTextEnhancerLocale', JSON.stringify('pt-BR')));
  await page.goto('/text-ai-assistants');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(languageButton(page)).toHaveAccessibleName('Interface language: English');
});

test('preserves saved workflows, drafts and in-flight generation and retranslates displayed errors', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('aiTextEnhancerWorkflows')) return;
    localStorage.setItem('aiTextEnhancerWorkflows', JSON.stringify([{
      name: 'My saved workflow',
      configs: [
        { id: 1, model: 'qwen-qwen3.8-flash', aiRole: 'General Assistant', options: { translateTo: 'pt', tone: 'Direct' }, enabled: true },
        { id: 2, model: 'openai-gpt-6-luna', aiRoleId: 'editor', options: { translateTo: 'uk' }, enabled: true },
      ],
    }]));
    localStorage.setItem('aiTextEnhancerLastSelectedWorkflow', JSON.stringify('My saved workflow'));
  });
  await page.route('**/auth/v1/signup**', route => route.fulfill({
    json: {
      access_token: 'test-access-token',
      refresh_token: 'test-refresh-token',
      expires_in: 3600,
      token_type: 'bearer',
      user: { id: 'localization-test-user', aud: 'authenticated', role: 'authenticated', is_anonymous: true },
    },
  }));
  await page.route('**/me', route => route.fulfill({ json: { profile: null } }));

  let sendResponse!: () => void;
  const holdResponse = new Promise<void>(resolve => { sendResponse = resolve; });
  await page.route('**/enhance', async route => {
    await holdResponse;
    await route.fulfill({
      json: {
        results: [
          { id: '1', status: 'success', enhancedText: 'Resultado de exemplo' },
          { id: '2', status: 'error', error: { code: 'LLM_ERROR', message: 'Raw backend detail' } },
        ],
        selection: { status: 'success', judge: 'jev', scores: { '1': 0.84 }, selectedResultId: '1' },
      },
    });
  });

  await page.goto('/text-ai-assistants');
  await expect(page.getByRole('heading', { name: 'My saved workflow' })).toBeVisible();
  const input = page.getByTestId('input-text');
  const context = page.getByTestId('context-text');
  await input.fill('Draft text');
  await context.fill('Background context');
  const requestSent = page.waitForRequest(request => request.url().endsWith('/enhance') && request.method() === 'POST');

  try {
    await page.getByTestId('enhance-button').click();
    const request = await requestSent;
    expect(request.postDataJSON().assistants.map((assistant: { options: { translateTo: string } }) => assistant.options.translateTo))
      .toEqual(['pt', 'uk']);
    await chooseLanguage(page, 'Українська');
    await expect(page.getByTestId('cancel-button')).toHaveText('Скасувати генерування');
    await expect(page.getByRole('status', { name: 'Асистент опрацьовує текст' })).toHaveCount(2);
    await expect(input).toHaveValue('Draft text');
    await expect(context).toHaveValue('Background context');
    await expect(page.getByRole('heading', { name: 'My saved workflow' })).toBeVisible();
  } finally {
    sendResponse();
  }

  await expect(page.getByRole('textbox', { name: 'Згенерований текст' })).toHaveValue('Resultado de exemplo');
  const error = page.getByTestId('assistant-card-2').getByRole('alert');
  await expect(error).toHaveText('Сервіс ШІ тимчасово недоступний. Спробуйте ще раз.');

  await chooseLanguage(page, 'Português (Portugal)');
  await expect(page.getByRole('textbox', { name: 'Texto gerado' })).toHaveValue('Resultado de exemplo');
  await expect(error).toHaveText('O serviço de IA está temporariamente indisponível. Tente novamente.');
  await expect(page.getByTestId('jev-score-1')).toHaveText(`Pontuação do Jev: ${new Intl.NumberFormat('pt-PT', { style: 'percent' }).format(0.84)}`);
  const assistant = page.getByTestId('assistant-card-1');
  await assistant.getByRole('button', { name: 'Editar as definições do assistente' }).click();
  const editor = page.getByRole('dialog');
  await expect(editor.getByRole('combobox', { name: 'Traduzir para', exact: true })).toHaveValue('pt');
  await expect(editor.getByRole('combobox', { name: 'Tom', exact: true })).toHaveValue('Direct');
  await expect(editor.getByRole('button', { name: 'Fechar', exact: true })).toBeVisible();
});
