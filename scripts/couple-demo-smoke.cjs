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
  await page.clock.setSystemTime(new Date('2026-12-09T12:00:00+09:00'));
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
      ['홈', '캘린더', '사진', '메모'],
    );
    assert.equal(await tab('홈').getAttribute('aria-selected'), 'true');
    // Elastic pull-to-refresh physically pulls content down and springs back up
    const ddayBeforePull = await button('함께한 날 편집').boundingBox();
    assert.ok(ddayBeforePull);
    const pullX = Math.round(viewport.width * 0.5);
    const pullStartY = Math.round(ddayBeforePull.y + 30);
    await page.mouse.move(pullX, pullStartY);
    await page.mouse.down();
    await page.mouse.move(pullX, pullStartY + 130, { steps: 10 });
    const ddayDuringPull = await button('함께한 날 편집').boundingBox();
    assert.ok(ddayDuringPull && ddayDuringPull.y > ddayBeforePull.y + 25, 'PullToRefresh should physically translate content downward');
    await page.mouse.up();
    await page.waitForTimeout(1100);
    const ddayAfterPull = await button('함께한 날 편집').boundingBox();
    assert.ok(
      ddayAfterPull && Math.abs(ddayAfterPull.y - ddayBeforePull.y) < 3,
      `PullToRefresh should spring content cleanly back to top (before=${ddayBeforePull.y}, after=${ddayAfterPull?.y})`,
    );
    await shot('01-home');

    // Speech bubble edit (20-char cap)
    await button('말풍선 한마디 편집').click();
    await dialog.getByRole('heading', { name: '말풍선 한마디', exact: true }).waitFor();
    await dialog.getByRole('textbox').fill('오늘도 데이투와 함께!');
    await dialog.getByRole('button', { name: '저장', exact: true }).click();
    await text('오늘도 데이투와 함께!').waitFor();

    // Home settings popover + Drag & Drop reorder + Resize (Figma 홈 4)
    const quickMemoBefore = await button('빠른 메모').boundingBox();
    await button('홈 설정').click();
    await text('메모 위젯의 순서를 변경해요.').waitFor();
    await shot('02-home-settings');
    await page.getByText('순서 변경', { exact: true }).click();
    await text('위젯을 끌어 원하는 위치에 놓으세요').waitFor();
    await shot('02b-home-drag-mode');
    const quickMemoDuring = await button('빠른 메모').boundingBox();
    assert.ok(quickMemoBefore && quickMemoDuring);
    assert.ok(Math.abs(quickMemoDuring.width - quickMemoBefore.width) < 4, '빠른 메모 width should stay stable in reorder mode');
    const firstDrag = page.getByTestId('draggable-memo-memo-movies');
    const secondDrag = page.getByTestId('draggable-memo-memo-sauce');
    await secondDrag.scrollIntoViewIfNeeded();
    const firstBox = await firstDrag.boundingBox();
    const secondBox = await secondDrag.boundingBox();
    assert.ok(firstBox && secondBox);
    if (firstBox.y >= 0 && firstBox.y + firstBox.height <= viewport.height - 54 && secondBox.y >= 0 && secondBox.y + secondBox.height <= viewport.height - 54) {
      await page.mouse.move(secondBox.x + secondBox.width / 2, secondBox.y + secondBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(120);
      const secondAfter = await secondDrag.boundingBox();
      assert.ok(secondAfter);
      if (viewport.width >= 330) {
        assert.ok(Math.abs(secondAfter.x - firstBox.x) < 12, 'Dragged memo should swap columns cleanly on Home');
      }
    }
    await button('완료').click();

    // Home resize mode check (border drag snaps 46 / 100 / 154)
    await button('홈 설정').click();
    await page.getByText('크기 변경', { exact: true }).click();
    await text('위젯 아래 테두리를 위아래로 끌어 크기를 조절하세요').waitFor();
    await shot('02c-home-resize-mode');
    const homeResizeHandle = page.getByTestId('resize-border-memo-sauce');
    await homeResizeHandle.scrollIntoViewIfNeeded();
    const hrBefore = await homeResizeHandle.boundingBox();
    assert.ok(hrBefore);
    const homeDragDy = hrBefore.y + 65 > viewport.height - 64 ? -65 : 65;
    await page.mouse.move(hrBefore.x + hrBefore.width / 2, hrBefore.y + hrBefore.height / 2);
    await page.mouse.down();
    await page.mouse.move(hrBefore.x + hrBefore.width / 2, hrBefore.y + hrBefore.height / 2 + homeDragDy, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(100);
    const hrAfter = await homeResizeHandle.boundingBox();
    assert.ok(hrAfter && Math.abs(hrAfter.y - hrBefore.y) > 30, 'Home widget bottom border drag should resize height');
    await button('완료').click();

    // Long-press on a widget automatically enters reorder mode
    const sauceTitle = button('떡꼬치 소스 😋 메모 열기');
    await sauceTitle.scrollIntoViewIfNeeded();
    const sauceBox = await sauceTitle.boundingBox();
    assert.ok(sauceBox);
    await page.mouse.move(sauceBox.x + sauceBox.width / 2, sauceBox.y + sauceBox.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(540);
    await page.mouse.up();
    await text('위젯을 끌어 원하는 위치에 놓으세요').waitFor();
    await button('완료').click();

    // Feed sort popover (Figma 홈 3) & multi-photo swipe on Home feed
    const nextPhotoBtn = button('즐거웠던 롯데월드 데이트! 💏 🎠 다음 사진');
    await nextPhotoBtn.scrollIntoViewIfNeeded();
    await nextPhotoBtn.click();
    await button('즐거웠던 롯데월드 데이트! 💏 🎠 이전 사진').waitFor();
    await button('즐거웠던 롯데월드 데이트! 💏 🎠 이전 사진').click();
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

    // Home Profile popover (Figma v5 홈 5~7: 이름 변경 / 파트너 데이로그 / 상징 색상 변경 / 문의하기 / 프로필 전환)
    await button('내 프로필').click();
    await text('프로필에 표시할 이름을 설정해요.').waitFor();
    await shot('02d-home-profile-popover');
    await page.getByText('이름 변경', { exact: true }).click();
    await dialog.getByRole('heading', { name: '내 프로필', exact: true }).waitFor();
    const nameSheetBox = await dialog.boundingBox();
    assert.ok(nameSheetBox && nameSheetBox.height >= 160, 'NameEditor sheet should not collapse');
    await close();
    await button('내 프로필').click();
    await page.getByText('상징 색상 변경', { exact: true }).click();
    await dialog.getByRole('heading', { name: '색상 선택', exact: true }).waitFor();
    const colorSheetBox = await dialog.boundingBox();
    assert.ok(colorSheetBox && colorSheetBox.height >= 240, 'SymbolColorEditor sheet should not collapse');
    assert.equal(await dialog.getByRole('radio', { name: '파트너 보라색', exact: true }).getAttribute('aria-disabled'), 'true');
    assert.equal(await dialog.getByRole('radio', { name: '나 보라색', exact: true }).getAttribute('aria-disabled'), 'true');
    await shot('13-symbol-colors');
    await close();

    // Unified Memo Editor (Figma v5 메모 2~4: font dropdown 15~19, 6-color bg & text palettes)
    await button('빠른 메모').click();
    await field('제목').fill('주말 메모');
    await field('내용').fill('다음에 가 볼 카페 정리하기');
    await dialog.getByRole('button', { name: '글자 크기 15', exact: true }).click();
    await dialog.getByRole('radio', { name: '글자 크기 17 선택', exact: true }).click();
    await dialog.getByRole('button', { name: '위젯 배경 색상', exact: true }).click();
    await dialog.getByRole('radio', { name: '위젯 배경 화이트', exact: true }).waitFor();
    await dialog.getByRole('radio', { name: '위젯 배경 크림', exact: true }).click();
    await dialog.getByRole('button', { name: '글씨 색상', exact: true }).click();
    await dialog.getByRole('radio', { name: '글씨 색상 기본', exact: true }).waitFor();
    await shot('04-memo-editor');
    await dialog.getByRole('radio', { name: '글씨 색상 레드', exact: true }).click();
    await dialog.getByRole('button', { name: '메모 저장', exact: true }).last().click();

    // 4th tab: Memo Board (Figma v5 메모 1, 6)
    await tab('메모').click();
    await page.getByRole('heading', { name: '메모', exact: true }).waitFor();
    await shot('05-memo-board');
    // Custom category add & filter check
    await button('카테고리 추가').click();
    await field('새 카테고리 이름').fill('여행');
    await button('카테고리 저장').click();
    await button('여행 카테고리').waitFor();
    await button('전체 카테고리').click();
    // Direct star toggle on memo card controls Home visibility (expanded, collapsed, and long-body cards)
    await button('주말 메모 홈에 표시').click();
    await button('주말 메모 홈 표시 해제').waitFor();
    await button('주말 메모 홈 표시 해제').click();

    // Collapsed 46px card: star must be visible, tappable, and non-overlapping with title & expand chevron
    const bucketStar = button('💪 버킷리스트 홈에 표시');
    const bucketTitle = button('💪 버킷리스트 메모 열기');
    const bucketChevron = button('💪 버킷리스트 메모 펼치기');
    await bucketStar.scrollIntoViewIfNeeded();
    const [bStarBox, bTitleBox, bChevBox] = await Promise.all([
      bucketStar.boundingBox(),
      bucketTitle.boundingBox(),
      bucketChevron.boundingBox(),
    ]);
    assert.ok(bStarBox && bTitleBox && bChevBox, 'collapsed memo star/title/chevron must have bounding boxes');
    assert.ok(bTitleBox.x + bTitleBox.width <= bStarBox.x + 1, 'collapsed memo title must not overlap star');
    assert.ok(bStarBox.x + bStarBox.width <= bChevBox.x + 1, 'collapsed memo star must not overlap expand chevron');
    await bucketStar.click();
    await button('💪 버킷리스트 홈 표시 해제').waitFor();
    await button('💪 버킷리스트 홈 표시 해제').click();

    // Long body card: star footer must sit strictly below body text with zero overlap
    const routineStar = button('헬스 루틴 🏋️ 홈에 표시');
    const routineBody = button('헬스 루틴 🏋️ 내용 편집');
    await routineStar.scrollIntoViewIfNeeded();
    const [rStarBox, rBodyBox] = await Promise.all([routineStar.boundingBox(), routineBody.boundingBox()]);
    assert.ok(rStarBox && rBodyBox, 'long-body memo star & body must have bounding boxes');
    assert.ok(rStarBox.y >= rBodyBox.y + rBodyBox.height - 1, 'long-body memo star must sit below body text');
    await button('메모 위젯 설정').click();
    await text('위젯 순서를 바꿔보세요.').waitFor();
    await shot('06-memo-board-menu');
    await page.getByText('순서 변경', { exact: true }).click();
    await text('위젯을 끌어 원하는 위치에 놓으세요').waitFor();
    const boardDragA = page.getByTestId('draggable-memo-memo-movies');
    const boardDragB = page.getByTestId('draggable-memo-memo-sauce');
    await boardDragB.scrollIntoViewIfNeeded();
    const baBox = await boardDragA.boundingBox();
    const bbBox = await boardDragB.boundingBox();
    assert.ok(baBox && bbBox);
    if (baBox.y >= 48 && bbBox.y >= 48 && bbBox.y + bbBox.height <= viewport.height - 54) {
      await page.mouse.move(bbBox.x + bbBox.width / 2, bbBox.y + bbBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(baBox.x + baBox.width / 2, baBox.y + baBox.height / 2, { steps: 10 });
      await page.mouse.up();
    }
    await button('완료').click();

    await button('메모 위젯 설정').click();
    await page.getByText('크기 변경', { exact: true }).click();
    const borderHandle = page.getByLabel('주말 메모 하단 테두리 크기 조절', { exact: true });
    await borderHandle.scrollIntoViewIfNeeded();
    const hBox = await borderHandle.boundingBox();
    assert.ok(hBox);
    const boardDragDy = hBox.y + 65 > viewport.height - 64 ? -65 : 65;
    await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2 + boardDragDy, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(100);
    const hBoxAfter = await borderHandle.boundingBox();
    assert.ok(hBoxAfter && Math.abs(hBoxAfter.y - hBox.y) > 30, 'Memo board widget bottom border drag should resize height');
    await button('완료').click();

    // Calendar & Schedule Editor & Settings & Search (Figma 캘린더 1~7)
    await tab('캘린더').click();
    await button('연도와 월 선택').waitFor();
    await shot('07-calendar');
    await button('설정').click();
    await dialog.getByRole('heading', { name: '설정', exact: true }).waitFor();
    const calSettingsBox = await dialog.boundingBox();
    assert.ok(calSettingsBox && calSettingsBox.height >= 180, 'Calendar settings sheet should not collapse');
    await dialog.getByRole('button', { name: '디데이 설정', exact: true }).waitFor();
    await close();
    await button('2026-12-09').click({ position: { x: 12, y: 12 } });
    await button('일정 추가').click();
    const schedBox = await dialog.boundingBox();
    assert.ok(schedBox && schedBox.height >= 240, 'ScheduleEditor sheet should not collapse');
    await field('일정 이름').fill('검증용 저녁 약속');
    await shot('08-schedule-editor');
    await dialog.getByRole('button', { name: '일정 저장', exact: true }).click();

    await button('일정 검색').click();
    await field('검색어').fill('익선동');
    await text('제목 ｜ 익선동 데이트💗').waitFor();
    await shot('09-calendar-search');
    await close();

    // Daylog Gallery (나 / 함께 / 파트너 via profile click) & Continuous Feed Detail (Figma 데이로그 1~10)
    await tab('사진').click();
    await page.getByRole('heading', { name: '나', exact: true }).waitFor();
    await button('즐거웠던 롯데월드 데이트! 💏 🎠').waitFor();
    await shot('10-daylog-gallery');
    // Horizontal swipe switches between 내 데이로그(👤) and 함께 데이로그(👥)
    const swipeY = Math.round(viewport.height * 0.62);
    const swipeRightX = Math.round(viewport.width * 0.78);
    const swipeLeftX = Math.round(viewport.width * 0.22);
    await page.mouse.move(swipeRightX, swipeY);
    await page.mouse.down();
    await page.mouse.move(swipeLeftX, swipeY, { steps: 10 });
    await page.mouse.up();
    await page.getByRole('heading', { name: '함께', exact: true }).waitFor();
    await page.mouse.move(swipeLeftX, swipeY);
    await page.mouse.down();
    await page.mouse.move(swipeRightX, swipeY, { steps: 10 });
    await page.mouse.up();
    await page.getByRole('heading', { name: '나', exact: true }).waitFor();
    await button('즐거웠던 롯데월드 데이트! 💏 🎠').click();
    await dialog.getByRole('heading', { name: '기록', exact: true }).waitFor();
    await shot('11-daylog-detail');
    // 2 comments preview + -더보기 opens full Comments sheet (데이로그 5)
    await dialog.getByRole('button', { name: '댓글 3개 전체 보기', exact: true }).click();
    const commentDialog = page.getByRole('dialog').last();
    await commentDialog.getByRole('heading', { name: '댓글', exact: true }).waitFor();
    await commentDialog.getByText(/회전목마 앞에서 찍은 사진/).waitFor();
    await shot('11b-daylog-comments');
    await commentDialog.getByRole('textbox', { name: '코멘트', exact: true }).fill('로컬 테스트 코멘트');
    await commentDialog.getByRole('button', { name: '코멘트 남기기', exact: true }).click();
    await commentDialog.getByText(/로컬 테스트 코멘트/).waitFor();
    await commentDialog.getByRole('button', { name: '로컬 테스트 코멘트 코멘트 삭제', exact: true }).click();
    assert.equal(await commentDialog.getByText(/로컬 테스트 코멘트/).count(), 0);
    await commentDialog.getByRole('button', { name: '닫기', exact: true }).click();
    // 3-dot menu on own post -> 게시물 삭제 / 게시물 편집 (데이로그 6)
    await dialog.getByRole('button', { name: '기연 게시물 메뉴', exact: true }).first().click();
    await dialog.getByRole('button', { name: '게시물 편집', exact: true }).waitFor();
    await dialog.getByRole('button', { name: '게시물 삭제', exact: true }).waitFor();
    await dialog.getByRole('button', { name: '기연 게시물 메뉴', exact: true }).first().click();
    await close();

    // Switch to 함께 tab & navigate to 파트너 Daylog via detail profile click
    await tab('함께 데이로그').click();
    await page.getByRole('heading', { name: '함께', exact: true }).waitFor();
    await button('깨굴 클라이밍 ㅎㅎ').waitFor();
    await button('깨굴 클라이밍 ㅎㅎ').click();
    await dialog.getByRole('heading', { name: '기록', exact: true }).waitFor();
    await dialog.getByRole('button', { name: '현산 데이로그 보기', exact: true }).first().click();
    await page.getByRole('heading', { name: '파트너', exact: true }).waitFor();
    await button('깨굴 클라이밍 ㅎㅎ').waitFor();
    assert.equal(await button('기록 추가').count(), 0);
    await shot('10b-daylog-partner');

    // Avatar Dressing from Home (male + female couple set + space background)
    await tab('홈').click();
    await button('아바타 꾸미기').click();
    const mannequin = page.getByTestId('mannequin');
    await mannequin.waitFor({ state: 'visible' });
    await shot('14-avatar-dressing');
    await page.getByRole('radio', { name: '앞머리 5', exact: true }).click();
    await button('남자 캐릭터').click();
    await page.getByRole('radio', { name: '앞머리 3', exact: true }).click();
    await button('코디 저장하기').click();
    await page.waitForTimeout(150);
    await shot('01b-home-custom-outfit');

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
