// 화면 표시와 버튼 동작. 섞기와 채점은 game.js, 순위 기록은 ranking.js가 맡음.
const $ = (id) => document.getElementById(id);
const SCREENS = ['screen-home', 'screen-quiz', 'screen-result'];

// 화면이 바뀐 직후의 클릭을 무시하는 시간.
// 두 번 누른 클릭이 새로 나온 보기나 버튼에 잘못 들어가는 것을 막음
const CLICK_GUARD_MS = 300;
const CANNOT_SAVE_TEXT = '이 브라우저에서는 저장할 수 없어 순위 기록이 남지 않습니다. 게임은 그대로 할 수 있습니다.';

let selectedDifficulty = DEFAULT_DIFFICULTY; // 첫 화면에서 고른 난이도
let game = null; // 진행 중인 판. 저장하지 않으므로 새로고침하면 사라짐
let questionShownAt = 0;
let timerId = null; // 남은 시간을 그리는 반복 작업
let viewChangedAt = -Infinity;

function markViewChanged() {
  viewChangedAt = performance.now();
}

function showScreen(id) {
  SCREENS.forEach((screen) => { $(screen).hidden = screen !== id; });
  window.scrollTo(0, 0);
  markViewChanged();
}

// 안내 문구를 보여줌. 빈 글자면 숨김
function showNotice(id, text) {
  $(id).textContent = text;
  $(id).hidden = text === '';
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// 첫 화면에서 고를 수 있는 게임. 난이도는 고를 때 붙임
const WHOLE_COURSES = ['all', 'speed'].map((mode) => ({ mode, category: ALL_CATEGORIES }));
const CATEGORY_COURSES = CATEGORIES.map((category) => ({ mode: 'category', category }));
const COURSES = [...WHOLE_COURSES, ...CATEGORY_COURSES];

const courseName = ({ mode, category }) => (mode === 'category' ? category : MODES[mode].name);
// '상(고3수준)'
const difficultyLabel = (difficulty) => `${difficulty}(${DIFFICULTIES[difficulty].level})`;
// '과학 · 상(고3수준)'처럼 지금 판의 이름과 난이도
const gameLabel = () => `${courseName(game)} · ${difficultyLabel(game.difficulty)}`;

// ── 난이도와 게임 선택 ──
function renderDifficulties() {
  Object.entries(DIFFICULTIES).forEach(([difficulty, { hanja, level, multiplier }]) => {
    const input = createElement('input');
    input.type = 'radio';
    input.name = 'difficulty';
    input.value = difficulty;
    input.checked = difficulty === selectedDifficulty;
    input.addEventListener('change', () => {
      selectedDifficulty = difficulty;
      refreshHome();
    });
    const label = createElement('label', 'difficulty');
    // 첫 줄 '上', 둘째 줄 '(고3수준, 점수 2배)'. 좁은 화면에서 쉼표 뒤에서만 줄이 바뀌게 '점수' 뒤는 줄 바꿈 없는 공백(\u00a0)
    label.append(input, createElement('span', 'difficulty-name', hanja),
      createElement('span', 'difficulty-info', `(${level}, 점수\u00a0${multiplier}배)`));
    $('difficulty-list').append(label);
  });
}

// '30문제 · 문제당 20초'
function describeMode(mode) {
  const { timeLimitMs } = MODES[mode];
  const limit = timeLimitMs === null ? '' : ` · 문제당 ${timeLimitMs / 1000}초`;
  return `${countQuestions(mode)}문제${limit}`;
}

// 카테고리 버튼의 그림. 가로세로 24칸에 그린 선이며, 여러 개면 나란히 놓음
const CATEGORY_ICONS = {
  한국사: ['M2 8.5c4 0 6-1.5 7-4.5h6c1 3 3 4.5 7 4.5l-2.5 3h-15zM5.5 11.5V20M18.5 11.5V20M9.5 20v-5.5h5V20M3 20h18'], // 기와집
  세계사: ['M12 3 3 8.5h18zM6 11.5V17M10 11.5V17M14 11.5V17M18 11.5V17M4.5 17h15M3 20.5h18'], // 그리스 신전
  과학: ['M8.5 3h7M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7.5 14.5h9'], // 플라스크
  지리: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18'], // 지구본
  '음악/미술': [
    'M9 18V5.5L20 3v13M9 9.5 20 7M9 18a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0zM20 16a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0z', // 음표
    'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 1.9-2.8H18c2 0 3-1.5 3-4 0-5-4-9-9-9zM7.5 12h.01M9.5 7.5h.01M15 7.5h.01', // 팔레트
  ],
  일반상식: ['M9 18h6M10 21h4M9 18c0-2-1-3-2-4.2a6.5 6.5 0 1 1 10 0c-1 1.2-2 2.2-2 4.2'], // 전구
};

// 장식이므로 화면 읽기 프로그램에서는 숨김
function createCategoryIcon(category) {
  const icon = createElement('span', 'category-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(...CATEGORY_ICONS[category].map((line) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    path.setAttribute('d', line);
    svg.append(path);
    return svg;
  }));
  return icon;
}

function createCourseButton(course) {
  const button = createElement('button', 'category');
  button.type = 'button';
  if (course.mode === 'category') button.append(createCategoryIcon(course.category));
  button.append(createElement('span', 'category-name', courseName(course)));
  if (course.mode !== 'category') {
    button.append(createElement('span', 'category-info', describeMode(course.mode)));
  }
  button.append(createElement('span', 'category-best'));
  button.addEventListener('click', () => startGame({ ...course, difficulty: selectedDifficulty }));
  return button;
}

function renderCourses() {
  $('mode-list').append(...WHOLE_COURSES.map(createCourseButton));
  $('category-list').append(...CATEGORY_COURSES.map(createCourseButton));
  $('category-mode-info').textContent = describeMode('category');
}

function renderScoreGuide() {
  const multipliers = Object.entries(DIFFICULTIES).map(([name, { multiplier }]) => `${name} ${multiplier}배`).join(', ');
  const combos = Object.entries(COMBO_BONUSES).map(([count, bonus]) => `${count}연속 +${bonus}점`).join(', ');
  const lines = [
    `정답 ${POINTS_PER_CORRECT}점에 난이도 배수를 곱합니다. ${multipliers}`,
    `${TIME_BONUS_LIMIT_MS / 1000}초가 되기 전에 맞히면 +${TIME_BONUS}점`,
    `힌트 없이 맞히면 +${NO_HINT_BONUS}점`,
    `이어서 맞히면 ${combos}. ${COMBO_CYCLE}연속을 넘으면 처음부터 다시 셉니다.`,
    '틀리거나 시간이 지나면 0점이고 감점은 없습니다.',
  ];
  $('score-guide-list').append(...lines.map((line) => createElement('li', '', line)));
}

// 고른 난이도의 게임별 최고 기록과 저장 안내를 새로 그림
async function refreshHome() {
  const bestOf = async (course, difficulty) => (await getRanking({ ...course, difficulty })).top[0];
  const difficulty = selectedDifficulty;
  const bests = await Promise.all(COURSES.map((course) => bestOf(course, difficulty)));
  // 다른 난이도에만 기록이 있어도 초기화할 수 있어야 함
  const allBests = await Promise.all(Object.keys(DIFFICULTIES).flatMap((name) => (
    COURSES.map((course) => bestOf(course, name)))));
  if (difficulty !== selectedDifficulty) return; // 읽는 동안 난이도를 바꿨으면 나중 것만 그림

  // 버튼은 COURSES와 같은 순서로 놓여 있음
  $('screen-home').querySelectorAll('.category').forEach((button, i) => {
    const best = bests[i];
    button.querySelector('.category-best').textContent = best
      ? `최고 ${best.score}점 · ${formatDuration(best.elapsedMs)} · ${best.nickname}`
      : '아직 기록 없음';
  });
  $('reset-button').hidden = !allBests.some(Boolean);
  showNotice('home-notice', await canSaveRecords() ? '' : CANNOT_SAVE_TEXT);
}

function showHome() {
  stopTimer();
  game = null;
  showScreen('screen-home');
  $('home-title').focus();
  refreshHome();
}

// ── 문제 풀이 ──
function startGame(course) {
  game = createGame(QUESTIONS, course);
  showScreen('screen-quiz');
  showQuestion();
}

// 위쪽 진행 칸. 지난 문제는 맞음/틀림, 지금 문제는 강조
function renderTrack() {
  $('quiz-track').classList.toggle('long', game.items.length > 10);
  $('quiz-track').replaceChildren(...game.items.map((_, i) => {
    const answer = game.answers[i];
    if (answer) return createElement('li', answer.correct ? 'correct' : 'wrong', answer.correct ? '○' : '✕');
    return createElement('li', i === game.index ? 'current' : '');
  }));
}

// 지금까지의 점수와 이어지고 있는 콤보
function renderScore() {
  const combo = countCombo(game);
  $('quiz-score').textContent = `${calculateScore(game)}점${combo >= 2 ? ` · ${combo}연속` : ''}`;
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

// 남은 시간을 그리고, 다 지났으면 고르지 않은 것으로 답을 확정함
function updateTimer() {
  const leftMs = Math.max(0, game.timeLimitMs - (performance.now() - questionShownAt));
  $('timer-bar').style.width = `${(leftMs / game.timeLimitMs) * 100}%`;
  $('timer-text').textContent = `${Math.ceil(leftMs / 1000)}초`;
  $('timer').classList.toggle('urgent', leftMs <= 3000);
  if (leftMs === 0) chooseAnswer(null);
}

function startTimer() {
  stopTimer();
  $('timer').hidden = game.timeLimitMs === null;
  if (game.timeLimitMs === null) return;
  timerId = setInterval(updateTimer, 100);
  updateTimer();
}

function showQuestion() {
  const question = currentQuestion(game);
  $('quiz-category').textContent = game.mode === 'category' ? gameLabel() : `${gameLabel()} · ${question.category}`;
  $('quiz-progress').textContent = `${game.index + 1}/${game.items.length}`;
  $('quiz-question').textContent = question.question;
  $('feedback').replaceChildren();
  $('feedback').className = 'feedback';
  $('next-button').hidden = true;
  $('hint-button').hidden = false;
  $('hint-button').disabled = false;
  $('hint-button').textContent = `힌트 보기 (오답 ${HINT_REMOVE_COUNT}개 지우기)`;

  $('choice-list').replaceChildren(...question.choices.map((choice, i) => {
    const button = createElement('button', 'choice');
    button.type = 'button';
    button.dataset.choice = choice;
    button.append(
      createElement('span', 'choice-number', String(i + 1)),
      createElement('span', 'choice-text', choice),
    );
    button.addEventListener('click', () => chooseAnswer(choice));
    return button;
  }));

  renderTrack();
  renderScore();
  window.scrollTo(0, 0);
  $('quiz-question').focus();
  markViewChanged();
  questionShownAt = performance.now();
  startTimer();
}

function handleHint() {
  const removed = useHint(game);
  if (!removed) return;
  const buttons = [...$('choice-list').querySelectorAll('.choice')];
  buttons.filter((button) => removed.includes(button.dataset.choice)).forEach((button) => {
    button.disabled = true;
    button.classList.add('removed');
    button.append(createElement('span', 'choice-mark', '✕ 제외'));
  });
  $('hint-button').disabled = true;
  $('hint-button').textContent = '힌트를 썼습니다';
  buttons.find((button) => !button.disabled).focus();
  markViewChanged();
}

// '+27점 (기본 20 · 시간 3 · 힌트 미사용 2 · 3연속 2)'
function describePoints({ points, combo }) {
  const parts = [['기본', points.base], ['시간', points.time], ['힌트 미사용', points.noHint], [`${combo}연속`, points.combo]]
    .filter(([, value]) => value > 0)
    .map(([name, value]) => `${name} ${value}`);
  return `+${sumPoints(points)}점 (${parts.join(' · ')})`;
}

// 제한 시간이 지났을 때는 choice가 null
function chooseAnswer(choice) {
  const result = submitAnswer(game, choice, performance.now() - questionShownAt);
  if (!result) return;
  stopTimer();

  const { answer, explanation } = currentQuestion(game);
  $('choice-list').querySelectorAll('.choice').forEach((button) => {
    button.disabled = true;
    if (button.dataset.choice === answer) {
      button.classList.add('correct');
      button.append(createElement('span', 'choice-mark', '○ 정답'));
    } else if (button.dataset.choice === result.choice) {
      button.classList.add('wrong');
      button.append(createElement('span', 'choice-mark', '✕ 내 답'));
    }
  });

  let title = `✕ 오답입니다. 정답: ${answer}`;
  if (result.correct) title = '○ 정답입니다!';
  if (result.timedOut) title = `✕ 시간이 지났습니다. 정답: ${answer}`;
  $('feedback').className = `feedback ${result.correct ? 'correct' : 'wrong'}`;
  $('feedback').replaceChildren(
    createElement('p', 'feedback-title', title),
    ...(result.correct ? [createElement('p', 'feedback-points', describePoints(result))] : []),
    createElement('p', '', explanation),
  );

  renderTrack();
  renderScore();
  $('hint-button').hidden = true;
  $('next-button').textContent = isLastQuestion(game) ? '결과 보기' : '다음 문제';
  $('next-button').hidden = false;
  $('next-button').focus();
  markViewChanged();
}

function handleNext() {
  if (goToNextQuestion(game)) showQuestion();
  else showResult();
}

// ── 최종 점수 ──
async function showResult() {
  $('result-title').textContent = `${gameLabel()} 결과`;
  $('result-score').textContent = `${calculateScore(game)}점`;
  $('result-correct').textContent = `${game.items.length}문제 중 ${countCorrect(game)}개`;
  $('result-time').textContent = formatDuration(game.elapsedMs);
  const points = totalPoints(game);
  $('result-base').textContent = `${points.base}점`;
  $('result-time-bonus').textContent = `+${points.time}점`;
  $('result-no-hint').textContent = `+${points.noHint}점`;
  $('result-combo').textContent = `+${points.combo}점`;
  $('nickname-input').value = '';
  $('nickname-error').textContent = '';
  showScreen('screen-result');
  $('result-title').focus();

  const canSave = await canSaveRecords();
  $('nickname-form').hidden = !canSave;
  showNotice('result-notice', canSave ? '' : CANNOT_SAVE_TEXT);
}

async function handleSave(event) {
  event.preventDefault();
  const nickname = cleanNickname($('nickname-input').value);
  if (!nickname) {
    $('nickname-error').textContent = `닉네임은 앞뒤 공백을 빼고 ${NICKNAME_MIN}~${NICKNAME_MAX}자로 적어 주세요.`;
    $('nickname-input').focus();
    return;
  }
  // 저장을 기다리는 동안 다시 눌러도 같은 판이 두 번 저장되지 않게 막음
  const played = game;
  if (played.saved) return;
  played.saved = true;
  $('save-button').disabled = true;
  const record = await saveRecord({
    nickname,
    mode: played.mode,
    category: played.category,
    difficulty: played.difficulty,
    score: calculateScore(played),
    elapsedMs: played.elapsedMs,
  });
  $('save-button').disabled = false;
  if (game !== played) return; // 저장하는 동안 다른 화면으로 넘어갔으면 그대로 둠

  if (record) {
    played.recordId = record.id;
    $('nickname-form').hidden = true;
    showNotice('result-notice', '기록을 저장했습니다.');
    openRanking(played);
  } else {
    played.saved = false;
    $('nickname-error').textContent = '저장하지 못했습니다. 이 기록은 남지 않습니다. 다시 시도해 주세요.';
  }
}

// ── 순위표 ──
function formatDate(iso) {
  const date = new Date(iso);
  const twoDigits = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}.${twoDigits(date.getMonth() + 1)}.${twoDigits(date.getDate())}`;
}

function createRankingRow(record, rank, isMine) {
  const row = createElement('tr', isMine ? 'mine' : '');
  const name = createElement('td', 'ranking-name');
  name.append(createElement('span', 'nickname', record.nickname));
  if (isMine) name.append(createElement('span', 'mine-tag', '이번 기록'));
  name.append(createElement('span', 'ranking-date', formatDate(record.date)));
  row.append(
    createElement('td', '', String(rank)),
    name,
    createElement('td', '', `${record.score}점`),
    createElement('td', '', formatDuration(record.elapsedMs)),
  );
  return row;
}

function createRankingTable(top, recordId) {
  const table = createElement('table', 'ranking');
  const head = createElement('tr');
  head.append(...['순위', '닉네임', '점수', '시간'].map((name) => {
    const cell = createElement('th', '', name);
    cell.scope = 'col';
    return cell;
  }));
  table.createTHead().append(head);
  table.createTBody().append(...top.map((record, i) => createRankingRow(record, i + 1, record.id === recordId)));
  return table;
}

// 한 게임의 한 난이도 순위. 이번 판의 기록이 있으면 표시함
async function createRankingBoard(course, difficulty, recordId) {
  const { top, myRank } = await getRanking({ ...course, difficulty }, recordId);
  const board = createElement('section', 'ranking-board');
  board.dataset.difficulty = difficulty;
  const title = createElement('h4', '', difficultyLabel(difficulty));
  title.tabIndex = -1;
  board.append(title);
  if (myRank !== null) {
    const limit = myRank > RANKING_SIZE ? ` 순위표에는 ${RANKING_SIZE}위까지만 나옵니다.` : '';
    board.append(createElement('p', 'notice', `이번 기록은 ${myRank}위입니다.${limit}`));
  }
  if (top.length > 0) {
    const table = createRankingTable(top, recordId);
    table.setAttribute('aria-label', `${courseName(course)} ${difficultyLabel(difficulty)} 순위`);
    board.append(table);
  } else {
    board.classList.add('empty');
    board.append(createElement('p', '', '아직 기록 없음'));
  }
  return board;
}

async function createRankingCourse(course, recordId) {
  const section = createElement('section', 'ranking-course');
  const boards = await Promise.all(Object.keys(DIFFICULTIES).map((name) => createRankingBoard(course, name, recordId)));
  section.append(createElement('h3', '', courseName(course)), ...boards);
  return section;
}

// 모든 게임과 난이도의 순위를 늘어놓은 팝업을 엶. played가 있으면 그 판의 게임과 난이도부터 보여 줌
async function openRanking(played = null) {
  const sections = await Promise.all(COURSES.map((course) => createRankingCourse(course, played?.recordId ?? null)));
  if ($('ranking-dialog').open) return;
  $('ranking-list').replaceChildren(...sections);
  $('ranking-dialog').showModal();
  $('ranking-list').scrollTop = 0;
  $('ranking-title').focus();
  if (played) {
    const courseIndex = COURSES.findIndex(({ mode, category }) => mode === played.mode && category === played.category);
    const board = sections[courseIndex].querySelector(`[data-difficulty="${played.difficulty}"]`);
    board.scrollIntoView({ block: 'start' });
    board.querySelector('h4').focus({ preventScroll: true });
  }
  markViewChanged();
}

// ── 이벤트 ──
document.addEventListener('click', (event) => {
  if (performance.now() - viewChangedAt < CLICK_GUARD_MS) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);

// Enter를 누르고 있으면 클릭이 되풀이되어 해설이 넘어가므로 막음
document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
});

$('hint-button').addEventListener('click', handleHint);
$('next-button').addEventListener('click', handleNext);
$('nickname-form').addEventListener('submit', handleSave);
$('result-ranking-button').addEventListener('click', () => openRanking(game));
$('home-ranking-button').addEventListener('click', () => openRanking());
$('ranking-close').addEventListener('click', () => {
  $('ranking-dialog').close();
  markViewChanged(); // 두 번 누른 클릭이 팝업 뒤의 버튼에 들어가지 않게 함
});
// 저장한 뒤에는 저장 버튼이 사라져 초점이 돌아갈 곳이 없으므로 옮겨 줌
$('ranking-dialog').addEventListener('close', () => {
  if (!$('screen-result').hidden) $('result-ranking-button').focus();
});
$('retry-button').addEventListener('click', () => startGame(game));
$('home-button').addEventListener('click', showHome);

$('quit-button').addEventListener('click', () => {
  $('quit-dialog').returnValue = ''; // Esc로 닫으면 그대로 이어서 풂
  $('quit-dialog').showModal();
});
$('quit-dialog').addEventListener('close', () => {
  if ($('quit-dialog').returnValue === 'quit') showHome();
  else if (isAnswered(game)) $('next-button').focus(); // 확인창이 열린 동안 제한 시간이 지난 경우
});

$('reset-button').addEventListener('click', () => $('reset-dialog').showModal());
$('reset-dialog').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('reset-dialog').close();
  if (event.submitter.value !== 'reset') return;
  const cleared = await clearRecords();
  await refreshHome();
  if (!cleared) showNotice('home-notice', '기록을 지우지 못했습니다.');
  $('home-title').focus();
});

renderDifficulties();
renderCourses();
renderScoreGuide();
refreshHome();
