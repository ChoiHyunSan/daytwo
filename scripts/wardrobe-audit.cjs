const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { PNG } = require('pngjs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const url = process.env.APP_TEST_URL || 'http://127.0.0.1:4784/';
const output = process.env.WARDROBE_CAPTURES;
const kits = [
  {
    id: 'male',
    label: '남자 캐릭터',
    side: 'male-side-01',
    selectedBang: 'male-bang-02',
    firstOutfit: '롱패딩',
    catalog: [
      ['앞머리', 11], ['옆머리', 8], ['눈', 7], ['눈썹', 5], ['입', 8],
      ['볼터치', 5], ['상의', 16], ['하의', 7], ['전신 의상', 4], ['신발', 4], ['악세사리', 9],
    ],
  },
  {
    id: 'female',
    label: '여자 캐릭터',
    side: 'side-01',
    selectedBang: 'bang-02',
    firstOutfit: '공주 드레스',
    catalog: [
      ['앞머리', 9], ['옆머리', 20], ['눈', 10], ['눈썹', 6], ['입', 12],
      ['볼터치', 5], ['상의', 13], ['하의', 9], ['전신 의상', 7], ['신발', 5], ['악세사리', 12],
    ],
  },
];

async function layout(mannequin) {
  return mannequin.evaluate((element) => {
    const svg = element.querySelector('svg');
    return {
      width: element.clientWidth, height: element.clientHeight, viewBox: svg.getAttribute('viewBox'),
      registered: [...svg.querySelectorAll('image')].every((image) => {
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((key) => Number(image.getAttribute(key)));
        return x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1080 && y + h <= 1337;
      }),
    };
  });
}

async function run() {
  if (output) await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
  try {
    for (const viewport of [{ width: 393, height: 852 }, { width: 320, height: 568 }, { width: 568, height: 320 }]) {
      for (const kit of kits) await checkKit(browser, viewport, kit);
    }
  } finally {
    await browser.close();
  }
}

async function checkKit(browser, viewport, kit) {
  const page = await browser.newPage({ viewport, locale: 'ko-KR' });
  try {
    await page.goto(url);
    await page.getByRole('button', { name: '아바타 꾸미기', exact: true }).click();
    const sheet = page.getByRole('dialog');
    const mannequin = sheet.getByTestId('mannequin');
    const tab = (name) => sheet.getByRole('tab', { name, exact: true });
    const button = (name) => sheet.getByRole('button', { name, exact: true });
    const options = sheet.getByRole('radio');
    await mannequin.waitFor();
    await button(kit.label).click();
    const initial = await layout(mannequin);
    assert.equal(initial.viewBox?.trim(), '0 0 1080 1337');
    assert.ok(initial.registered);
    const actions = await Promise.all(['되돌리기', '초기화', 'PNG 저장', '코디 저장하기']
      .map((name) => button(name).boundingBox()));
    assert.ok(actions.every((bounds) => bounds && Math.abs(bounds.y - actions[0].y) < 2 &&
      bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1), 'toolbar must stay on one row');
    let checked = 0;
    for (const [section, count] of kit.catalog) {
      await tab(section).click();
      assert.equal(await options.count(), count, section);
      for (let index = 0; index < count; index++) {
        const option = options.nth(index);
        await option.click();
        await option.getByTestId('avatar-choice-selected').waitFor({ state: 'attached' });
        for (const control of [mannequin, button('코디 저장하기')]) {
          const bounds = await control.boundingBox();
          assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width + 1 &&
            bounds.y + bounds.height <= viewport.height + 1, 'preview or save button clipped');
        }
        assert.deepEqual(await layout(mannequin), initial, section + ' ' + (index + 1) + ' changed mannequin geometry');
        checked++;
      }
      // Reset optional outfit / accessory after cycling so hair & top/bottom stay visible for subsequent checks
      if (section === '전신 의상' || section === '악세사리') {
        await options.first().click();
      }
    }
    // Verify non-destructive cap (hideHair) rule
    await tab('앞머리').click();
    await options.nth(1).click();
    await tab('악세사리').click();
    await sheet.getByRole('radio', { name: '캡모자', exact: true }).click();
    await tab('앞머리').click();
    await sheet.getByTestId('wardrobe-override-banner').waitFor();
    await button('캡모자 벗기').click();
    assert.equal(await sheet.getByTestId('wardrobe-override-banner').count(), 0);
    assert.equal(await options.nth(1).getAttribute('aria-checked'), 'true');
    // Verify non-destructive full outfit (전신 의상) rule
    await tab('전신 의상').click();
    await sheet.getByRole('radio', { name: kit.firstOutfit, exact: true }).click();
    await tab('상의').click();
    await sheet.getByTestId('wardrobe-override-banner').waitFor();
    await button('전신 의상 벗기').click();
    assert.equal(await sheet.getByTestId('wardrobe-override-banner').count(), 0);
    await tab('눈썹').click();
    await sheet.getByRole('radio', { name: '선택 안 함' }).click();
    await button('되돌리기').click();
    assert.equal(await sheet.getByRole('radio', { name: '선택 안 함' }).getByTestId('avatar-choice-selected').count(), 0);
    await button('초기화').click();
    await tab('앞머리').click();
    assert.equal(await options.first().getByTestId('avatar-choice-selected').count(), 1);
    await options.nth(1).click();
    if (output) {
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.screenshot({ path: path.join(output, 'studio-' + kit.id + '-' + viewport.width + '.png'), animations: 'disabled' });
    }
    if (viewport.width === 393) {
      const saving = page.waitForEvent('download');
      await button('PNG 저장').click();
      const file = await saving;
      const rendered = PNG.sync.read(await fs.readFile(await file.path()));
      assert.equal(rendered.width, 1080);
      assert.equal(rendered.height, 1337);
      assert.equal(rendered.data[3], 0, 'background should be transparent');
      const ink = rendered.data.filter((value, index) => index % 4 === 3 && value > 127).length;
      assert.ok(ink > 10_000 && ink < 700_000, 'PNG must contain the character line art');
      if (output) await file.saveAs(path.join(output, 'studio-' + kit.id + '-export.png'));
    }
    await button('코디 저장하기').click();
    await sheet.waitFor({ state: 'hidden' });
    await page.reload();
    await page.getByRole('button', { name: '아바타 꾸미기', exact: true }).click();
    await button(kit.label).click();
    await options.nth(1).getByTestId('avatar-choice-selected').waitFor({ state: 'attached' });
    if (viewport.width === 393) {
      await page.evaluate(({ id, selectedBang, side }) => {
        const key = 'daytwo.demo.v1';
        const journal = JSON.parse(localStorage.getItem(key));
        const active = journal.active ?? 1;
        const look = journal.outfitSets?.[active]?.[id];
        if (!look || look.kit !== id || look.studio.bang !== selectedBang) {
          throw new Error('An outfit must store its kit and immutable IDs.');
        }
        if (id === 'female') delete look.kit; // Existing female outfits predate kit selection.
        look.studio.bang = 'removed-part';
        look.studio.side = side;
        localStorage.setItem(key, JSON.stringify(journal));
      }, kit);
      await page.reload();
      await page.getByRole('button', { name: '아바타 꾸미기', exact: true }).click();
      await button(kit.label).click();
      await options.first().getByTestId('avatar-choice-selected').waitFor({ state: 'attached' });
      assert.equal(await button(kit.label).getAttribute('aria-pressed'), 'true');
      await tab('옆머리').click();
      await options.first().getByTestId('avatar-choice-selected').waitFor({ state: 'attached' });
    }
    if (viewport.height < 600) {
      const savedChoice = options.last();
      await savedChoice.click();
      await button('코디 저장하기').click();
      await sheet.waitFor({ state: 'hidden' });
      await page.getByRole('button', { name: '아바타 꾸미기', exact: true }).click();
      await button(kit.label).click();
      await savedChoice.getByTestId('avatar-choice-selected').waitFor({ state: 'attached' });
      const list = sheet.getByTestId('wardrobe-choices');
      await page.waitForFunction(({ option, scroll }) => {
        const item = option.getBoundingClientRect();
        const viewport = scroll.getBoundingClientRect();
        return item.top >= viewport.top && item.bottom <= viewport.bottom + 1;
      }, { option: await savedChoice.elementHandle(), scroll: await list.elementHandle() });
    }
    console.log(viewport.width + ' × ' + viewport.height + ' · ' + kit.label + ' · ' + checked + ' wardrobe choices checked');
  } finally {
    await page.close();
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
