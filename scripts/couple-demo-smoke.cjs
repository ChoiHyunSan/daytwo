const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const url = process.env.APP_TEST_URL || 'http://127.0.0.1:4784/';
const captures = process.env.COUPLE_CANVAS_DIR;
const standard = { width: 393, height: 852 };
const sizes = process.env.COUPLE_STANDARD_ONLY === '1'
  ? [standard]
  : [standard, { width: 320, height: 568 }, { width: 568, height: 320 }, { width: 820, height: 1180 }];

async function verify(browser, viewport, capture) {
  const context = await browser.newContext({ viewport, locale: 'ko-KR', timezoneId: 'Asia/Seoul', hasTouch: true });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00+09:00'));
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (label) => page.getByRole('button', { name: label, exact: true });
  const tab = (label) => page.getByRole('tab', { name: label, exact: true });
  const text = (label) => page.getByText(label, { exact: true });
  const field = (label) => page.getByRole('textbox', { name: label, exact: true });
  const dialog = page.getByRole('dialog');
  const close = () => dialog.getByRole('button', { name: '닫기', exact: true }).click();
  const shot = async (name) => {
    if (!capture) return;
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (image) => image.decode().catch(() => {})));
    });
    await page.screenshot({ path: path.join(captures, `${name}.png`), animations: 'disabled' });
  };

  try {
    await page.goto(url);
    await button('함께한 날 편집').waitFor();
    assert.deepEqual(
      await page.getByRole('tab').evaluateAll((items) => items.map((item) => item.getAttribute('aria-label'))),
      ['홈', '캘린더', '사진', '프로필'],
    );
    assert.equal(await tab('홈').getAttribute('aria-selected'), 'true');
    await shot('01-home');

    // Speech bubble edit (20-char cap)
    await button('말풍선 한마디 편집').click();
    await dialog.getByRole('heading', { name: '말풍선 한마디', exact: true }).waitFor();
    await dialog.getByRole('textbox').fill('오늘도 데이투와 함께!');
    await dialog.getByRole('button', { name: '저장', exact: true }).click();
    await text('오늘도 데이투와 함께!').waitFor();

    // Home settings popover + Drag & Drop reorder (Figma 홈 4)
    await button('홈 설정').click();
    await text('메모 위젯의 순서를 변경해요.').waitFor();
    await shot('02-home-settings');
    await page.getByText('순서 변경', { exact: true }).click();
    await text('위젯을 끌어 원하는 위치에 놓으세요').waitFor();
    await shot('02b-home-drag-mode');
    const firstDrag = page.getByTestId('draggable-memo-memo-movies');
    const secondDrag = page.getByTestId('draggable-memo-memo-sauce');
    const firstBox = await firstDrag.boundingBox();
    const secondBox = await secondDrag.boundingBox();
    assert.ok(firstBox && secondBox);
    await page.mouse.move(secondBox.x + secondBox.width / 2, secondBox.y + 14);
    await page.mouse.down();
    await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2, { steps: 10 });
    await page.mouse.up();
    await button('완료').click();

    // Feed sort popover (Figma 홈 3)
    await button('데이로그 정렬').click();
    await text('추억이 무작위로 섞여요').waitFor();
    await shot('03-home-sort');
    await page.getByText('랜덤순', { exact: true }).click();
    assert.match(await button('데이로그 정렬').innerText(), /랜덤순/);
    await button('데이로그 정렬').click();
    await page.getByText('최신순', { exact: true }).last().click();

    // D-day edit
    await button('함께한 날 편집').click();
    await field('우리 이름').fill('현산 ❤️ 기연');
    await dialog.getByRole('button', { name: '저장', exact: true }).click();

    // Unified Memo Board & Editor (Figma 메모 6 / 37 / 38 / 41)
    await button('빠른 메모').click();
    await field('제목').fill('주말 메모');
    await field('내용').fill('다음에 가 볼 카페 정리하기');
    await shot('04-memo-editor');
    await dialog.getByRole('button', { name: '메모 저장', exact: true }).last().click();

    await button('메모 전체 보기').first().click();
    await dialog.getByRole('heading', { name: '메모', exact: true }).waitFor();
    await shot('05-memo-board');
    await button('메모 위젯 설정').click();
    await text('위젯 순서를 바꿔보세요.').waitFor();
    await shot('06-memo-board-menu');
    await button('메모 위젯 설정').click();
    await close();

    // Calendar & Schedule Editor & Search (Figma 캘린더 1~7)
    await tab('캘린더').click();
    await button('연도와 월 선택').waitFor();
    await shot('07-calendar');
    await button('2026-12-09').click({ position: { x: 12, y: 12 } });
    await button('일정 추가').click();
    await field('일정 이름').fill('검증용 저녁 약속');
    await shot('08-schedule-editor');
    await dialog.getByRole('button', { name: '일정 저장', exact: true }).click();

    await button('일정 검색').click();
    await field('검색어').fill('익선동');
    await text('제목 ｜ 익선동 데이트💗').waitFor();
    await shot('09-calendar-search');
    await close();

    // Daylog Gallery & Continuous Feed Detail (Figma 데이로그 1~9)
    await tab('사진').click();
    await button('즐거웠던 롯데월드 데이트! 💏 🎠').waitFor();
    await shot('10-daylog-gallery');
    await button('즐거웠던 롯데월드 데이트! 💏 🎠').click();
    await dialog.getByRole('heading', { name: '기록', exact: true }).waitFor();
    await shot('11-daylog-detail');
    await dialog.getByRole('button', { name: '코멘트 쓰기', exact: true }).first().click();
    await field('코멘트').fill('로컬 테스트 코멘트');
    await dialog.getByRole('button', { name: '코멘트 남기기', exact: true }).click();
    await page.getByText(/로컬 테스트 코멘트/).waitFor();
    await dialog.getByRole('button', { name: '로컬 테스트 코멘트 코멘트 삭제', exact: true }).click();
    assert.equal(await page.getByText(/로컬 테스트 코멘트/).count(), 0);
    await close();

    // Profile, Symbol Colors, Avatar Dressing
    await tab('프로필').click();
    await shot('12-profile');
    await button('상징 색상 변경').click();
    await dialog.getByRole('heading', { name: '색상 선택', exact: true }).waitFor();
    await shot('13-symbol-colors');
    await close();

    await button('아바타 꾸미기').click();
    const mannequin = page.getByTestId('mannequin');
    await mannequin.waitFor({ state: 'visible' });
    await shot('14-avatar-dressing');
    await page.getByRole('radio', { name: '앞머리 5', exact: true }).click();
    await button('코디 저장하기').click();

    // Reload persistence check
    await page.reload();
    await text('오늘도 데이투와 함께!').waitFor();

    assert.deepEqual(errors, []);
    console.log(`${viewport.width}×${viewport.height} · DayTwo smoke passed`);
  } finally {
    await context.close();
  }
}

(async () => {
  if (captures) await fs.mkdir(captures, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
  try {
    for (const size of sizes) await verify(browser, size, size === standard && !!captures);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
