// Exercise the Guide's search and calculator in an isolated, slower mobile UI.
import assert from 'node:assert/strict';
import { RPG_RULE_SECTIONS } from '../src/core/rpgRules.js';
const expectedRuleIds = RPG_RULE_SECTIONS.flatMap(section => section.rules.map(rule => String(rule.id))).sort();
import fs from 'node:fs/promises';
const { chromium } = await import(process.env.MYOWNDEX_PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage(), errors = [], checks = [], timings = [];
page.on('pageerror', error => errors.push(error.message));
await context.route('**/api/**', route => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.fallback() : route.abort());
try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(process.env.MYOWNDEX_SMOKE_URL || 'http://localhost:3000', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Abrir o Guia do Treinador', exact: true }).click();
    const guide = page.locator('.trainer-guide'), search = guide.getByRole('searchbox', { name: 'Pesquisar regras' });
    await search.waitFor();
    assert.equal(await guide.locator('.guide-rule-card').count(), expectedRuleIds.length);
    assert.deepEqual((await guide.locator('.guide-rule-card').evaluateAll(cards => cards.map(card => card.dataset.ruleId))).sort(), expectedRuleIds);
    const subjects = await guide.locator('.guide-chapters button').evaluateAll(buttons => buttons.map(button => ({
        width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height,
        parent: button.parentElement.getBoundingClientRect().width,
    })));
    assert.ok(subjects.every(button => button.width < button.parent / 2 && button.height >= 44), 'subjects stay compact and touch accessible');
    assert.ok(await guide.locator('.guide-hero').evaluate(element => element.getBoundingClientRect().height <= 100), 'the guide header leaves room for reading');

    assert.equal(await guide.locator('.guide-short-example').count(), expectedRuleIds.length, 'every rule has a concise Pokémon example');
    assert.equal(await guide.locator('.guide-worked-scene').count(), 0, 'full scenes mount only on demand');
    const smallEffects = guide.locator('[data-rule-id="6.2"]');
    await smallEffects.locator(':scope > summary').click();
    assert.match(await smallEffects.locator('.guide-short-example').innerText(), /Ekans.*Poison Sting.*Pikachu/);
    const comparison = smallEffects.getByRole('region', { name: 'Poison e Badly Poisoned', exact: true });
    assert.match(await comparison.innerText(), /A força aumenta mesmo se o Pokémon não perder vida/);
    assert.match(await comparison.innerText(), /troca não cura por si só/);
    assert.equal(await smallEffects.locator('.guide-rule-full-rule').evaluate(element => element.open), false, 'a reader sees the answer before formulas');
    await smallEffects.locator('.guide-rule-full-rule > summary').click();
    assert.match(await smallEffects.locator('.guide-worked-scene').innerText(), /Tyranitar/);
    assert.equal(await smallEffects.locator('[data-audit-case="poison-comparison"]').count(), 1);
    assert.equal(await smallEffects.locator('[data-audit-case="poison"]').evaluate(element => element.open), false, 'opening the explanation never forces technical mathematics');
    assert.equal(await guide.getByText('Imagine um efeito de 3 partes em 16 de HP', { exact: false }).count(), 0, 'the unsupported numerical example is absent');
    await smallEffects.locator(':scope > summary').click();
    const searchFor = async value => {
        await search.fill(value);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    await searchFor('possibilidades para o veneno');
    assert.equal(await guide.locator('[data-rule-id="6.2"] [data-audit-case="poison"]').evaluate(element=>element.open),true,'search opens the explanation of alternative outcomes');
    assert.match(await guide.locator('[data-audit-case="poison"] .guide-audit-intro').innerText(),/não aplique os dois na mesma rodada/);
    await searchFor('');
    await guide.getByRole('button', { name: 'Batalha', exact: true }).click();
    assert.equal(await guide.locator('.guide-rule-card').count(), 8);
    await searchFor('Tackle');
    assert.ok((await guide.locator('.guide-rule-card').count()) > 0);
    await guide.getByRole('button', { name: 'Todos', exact: true }).click();
    await searchFor('regra 50');
    assert.equal(await guide.locator('.guide-rule-card').count(), 1);
    assert.equal(await guide.locator('.guide-rule-card').getAttribute('data-rule-id'), '8.10');
    await searchFor('');
    checks.push('topic filtering and reading number 50');
    for (const theme of ['Claro', 'Escuro']) {
        await page.getByRole('radio', { name: theme, exact: true }).click();
        for (const width of [320, 390, 768, 1280, 1440]) {
            await page.setViewportSize({ width, height: 844 });
            if (width <= 700) await page.locator('.app-curtain-grip').press('End');
            const started = Date.now();
            await searchFor('AÇÃO');
            const accented = await guide.locator('.guide-rule-card').evaluateAll(cards => cards.map(card => card.dataset.ruleId));
            await searchFor('acao');
            assert.deepEqual(await guide.locator('.guide-rule-card').evaluateAll(cards => cards.map(card => card.dataset.ruleId)), accented);
            assert.ok(accented.length > 0);
            await searchFor('Eevee dorme');
            assert.ok(await guide.locator('.guide-rule-card').count() > 0);
            await searchFor('veneno');
            assert.equal(await guide.locator('[data-rule-id="6.2"] .guide-rule-full-rule').evaluate(element => element.open), false, 'common search terms do not reveal equations');
            await searchFor('2 de 3 HP');
            assert.equal(await guide.locator('[data-rule-id="6.2"] .guide-rule-full-rule').evaluate(element => element.open), true, 'search reveals a match found in the audited case');
            assert.equal(await guide.locator('[data-rule-id="6.2"] [data-audit-case="poison"]').evaluate(element => element.open), true, 'an exact result search opens the reproducible case');
            await searchFor('__nada_encontrado__');
            await guide.getByText('Nenhuma regra encontrada neste assunto. Tente outro termo ou selecione Todos.', { exact: true }).waitFor();
            await searchFor('');
            assert.equal(await guide.locator('.guide-rule-card').count(), expectedRuleIds.length);
            timings.push({ theme, width, sequenceMs: Date.now() - started });
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || scrollY !== 0), false);
            checks.push(`search accents, proportions, empty/reset ${theme} ${width}`);
        }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const rule = guide.locator('.guide-rule-card').first();
    await rule.locator(':scope > summary').click();
    assert.equal(await rule.evaluate(element => element.open), true);
    const fullRule = rule.locator('.guide-rule-full-rule');
    assert.equal(await fullRule.evaluate(element => element.open), false, 'the readable scene comes before optional details');
    assert.match(await rule.locator('.guide-short-example').innerText(), /Pikachu.*Pidgey.*Velocidade/);
    await fullRule.locator(':scope > summary').press('Enter');
    assert.equal(await fullRule.evaluate(element => element.open), true, 'plain-language explanation is keyboard accessible');
    const technicalRule = fullRule.locator('.guide-rule-technical');
    assert.equal(await technicalRule.evaluate(element => element.open), false, 'no technical math is forced after opening the explanation');
    await technicalRule.locator(':scope > summary').press('Enter');
    assert.equal(await technicalRule.evaluate(element => element.open), true, 'technical reference can be revealed with the keyboard');
    await guide.locator('.guide-calculator > summary').click();
    const levelInput=guide.getByLabel('Nível atual', { exact: true });
    assert.equal(await levelInput.inputValue(),'','calculator waits for the actual sheet');
    await levelInput.focus();
    await levelInput.blur();
    assert.equal(await levelInput.inputValue(),'','leaving an empty field never invents a value');
    await levelInput.fill('100');
    assert.match(await guide.locator('#'+await levelInput.getAttribute('aria-describedby')).innerText(), /Nível máximo/);
    assert.equal(await levelInput.getAttribute('max'),'100');
    await levelInput.fill('20');
    assert.equal(await rule.evaluate(element => element.open), true, 'calculator updates preserve the manually opened rule');
    assert.equal(await fullRule.evaluate(element => element.open), true, 'calculator updates preserve the full explanation too');
    assert.equal(await technicalRule.evaluate(element => element.open), true, 'calculator preserves intentionally opened calculations');
    await searchFor('__nada_encontrado__');
    await guide.getByRole('button', { name: 'Como aguentar um golpe decisivo', exact: true }).click();
    const protection = guide.locator('[data-rule-id="3.4"]');
    await page.waitForFunction(() => document.querySelector('[data-rule-id="3.4"]')?.open);
    assert.equal(await guide.locator('.guide-rule-card').count(), expectedRuleIds.length);
    assert.equal(await protection.locator('.guide-rule-full-rule').evaluate(element => element.open), true);
    assert.equal(await protection.locator(':scope > summary').evaluate(element => element === document.activeElement), true);
    await protection.locator(':scope > summary').press('Enter');
    assert.equal(await protection.evaluate(element => element.open), false);
    checks.push('calculator, preserved disclosure, protection jump and keyboard toggle');
    const paper=guide.locator('details').filter({has:page.locator(':scope > summary').filter({hasText:'Contas para jogar na mesa'})}).first();
    await paper.locator(':scope > summary').click();
    for(const width of [320,390,768,1280]){
        await page.setViewportSize({width,height:844});
        await paper.scrollIntoViewIfNeeded();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Paper math must fit every screen');
        assert.ok(await paper.evaluate(el => el.getBoundingClientRect().width >= Math.min(innerWidth * .7, 450)), 'Paper calculations should not be squeezed into a narrow column');
    }
    assert.match(await paper.innerText(),/26 de 36/);
    checks.push('level cap and exact paper probabilities at four widths');
    if (process.env.MYOWNDEX_REVIEW_IMAGES === '1') {
        for (const theme of ['Claro', 'Escuro']) {
            await page.getByRole('radio', { name: theme, exact: true }).click();
            await searchFor('dano');
            await page.screenshot({ path: `/tmp/myowndex-guide-252-${theme}.png` });
        }
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ checks, timings, cpuSlowdown: 4, errors }, null, 2));
} catch (error) {
    await page.screenshot({ path: '/tmp/myowndex-guide-252-failure.png' });
    await fs.writeFile('/tmp/myowndex-guide-252-failure.txt', await page.locator('body').innerText());
    throw error;
} finally { await context.close(); await browser.close(); }
