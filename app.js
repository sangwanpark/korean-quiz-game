// 화면 표시와 버튼 동작. 섞기와 채점은 game.js, 순위 기록은 ranking.js가 맡음.
const $ = (id) => document.getElementById(id);
const SCREENS = ['screen-home', 'screen-quiz', 'screen-result', 'screen-ranking'];

// 화면이 바뀐 직후의 클릭을 무시하는 시간.
// 두 번 누른 클릭이 새로 나온 보기나 버튼에 잘못 들어가는 것을 막음
const CLICK_GUARD_MS = 300;
const CANNOT_SAVE_TEXT = '이 브라우저에서는 저장할 수 없어 순위 기록이 남지 않습니다. 게임은 그대로 할 수 있습니다.';

let selectedDifficulty = DEFAULT_DIFFICULTY; // 첫 화면에서 고른 난이도
let game = null; // 진행 중인 판. 저장하지 않으므로 새로고침하면 사라짐
let questionShownAt = 0;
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

// '과학 · 상'처럼 지금 판의 카테고리와 난이도
const gameLabel = () => `${game.category} · ${game.difficulty}`;

// ── 난이도와 카테고리 선택 ──
function renderDifficulties() {
  Object.entries(DIFFICULTIES).forEach(([difficulty, level]) => {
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
    label.append(input, createElement('span', 'difficulty-name', difficulty), createElement('span', 'difficulty-level', level));
    $('difficulty-list').append(label);
  });
}

function renderCategories() {
  CATEGORIES.forEach((category) => {
    const button = createElement('button', 'category');
    button.type = 'button';
    button.dataset.category = category;
    button.append(createElement('span', 'category-name', category), createElement('span', 'category-best'));
    button.addEventListener('click', () => startGame(category, selectedDifficulty));
    $('category-list').append(button);
  });
}

// 고른 난이도의 카테고리별 최고 기록과 저장 안내를 새로 그림
async function refreshHome() {
  const bestOf = async (category, difficulty) => (await getRanking(category, difficulty)).top[0];
  const difficulty = selectedDifficulty;
  const bests = await Promise.all(CATEGORIES.map((category) => bestOf(category, difficulty)));
  // 다른 난이도에만 기록이 있어도 초기화할 수 있어야 함
  const allBests = await Promise.all(Object.keys(DIFFICULTIES).flatMap((name) => (
    CATEGORIES.map((category) => bestOf(category, name)))));
  if (difficulty !== selectedDifficulty) return; // 읽는 동안 난이도를 바꿨으면 나중 것만 그림

  $('category-list').querySelectorAll('.category').forEach((button) => {
    const best = bests[CATEGORIES.indexOf(button.dataset.category)];
    button.querySelector('.category-best').textContent = best
      ? `최고 ${best.score}점 · ${formatDuration(best.elapsedMs)} · ${best.nickname}`
      : '아직 기록 없음';
  });
  $('reset-button').hidden = !allBests.some(Boolean);
  showNotice('home-notice', await canSaveRecords() ? '' : CANNOT_SAVE_TEXT);
}

function showHome() {
  game = null;
  showScreen('screen-home');
  $('home-title').focus();
  refreshHome();
}

// ── 문제 풀이 ──
function startGame(category, difficulty) {
  game = createGame(QUESTIONS, category, difficulty);
  showScreen('screen-quiz');
  showQuestion();
}

// 위쪽 진행 칸. 지난 문제는 맞음/틀림, 지금 문제는 강조
function renderTrack() {
  $('quiz-track').replaceChildren(...game.items.map((_, i) => {
    const answer = game.answers[i];
    if (answer) return createElement('li', answer.correct ? 'correct' : 'wrong', answer.correct ? '○' : '✕');
    return createElement('li', i === game.index ? 'current' : '');
  }));
}

function showQuestion() {
  const question = currentQuestion(game);
  $('quiz-category').textContent = gameLabel();
  $('quiz-progress').textContent = `${game.index + 1}/${game.items.length}`;
  $('quiz-question').textContent = question.question;
  $('feedback').replaceChildren();
  $('feedback').className = 'feedback';
  $('next-button').hidden = true;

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
  window.scrollTo(0, 0);
  $('quiz-question').focus();
  markViewChanged();
  questionShownAt = performance.now();
}

function chooseAnswer(choice) {
  const result = submitAnswer(game, choice, performance.now() - questionShownAt);
  if (!result) return;

  const { answer, explanation } = currentQuestion(game);
  $('choice-list').querySelectorAll('.choice').forEach((button) => {
    button.disabled = true;
    if (button.dataset.choice === answer) {
      button.classList.add('correct');
      button.append(createElement('span', 'choice-mark', '○ 정답'));
    } else if (button.dataset.choice === choice) {
      button.classList.add('wrong');
      button.append(createElement('span', 'choice-mark', '✕ 내 답'));
    }
  });

  $('feedback').className = `feedback ${result.correct ? 'correct' : 'wrong'}`;
  $('feedback').replaceChildren(
    createElement('p', 'feedback-title', result.correct ? '○ 정답입니다!' : `✕ 오답입니다. 정답: ${answer}`),
    createElement('p', '', explanation),
  );

  renderTrack();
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
  $('nickname-input').value = '';
  $('nickname-error').textContent = '';
  showScreen('screen-result');
  $('result-title').focus();

  const canSave = await canSaveRecords();
  $('nickname-form').hidden = !canSave;
  $('skip-button').textContent = canSave ? '저장하지 않고 순위 보기' : '순위 보기';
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
  if (game.saved) return;
  game.saved = true;
  $('save-button').disabled = true;
  $('skip-button').disabled = true;
  const record = await saveRecord({
    nickname,
    category: game.category,
    difficulty: game.difficulty,
    score: calculateScore(game),
    elapsedMs: game.elapsedMs,
  });
  $('save-button').disabled = false;
  $('skip-button').disabled = false;

  if (record) {
    showRanking(record.id);
  } else {
    game.saved = false;
    $('nickname-error').textContent = '저장하지 못했습니다. 이 기록은 남지 않습니다. 다시 시도하거나 순위 보기로 넘어가 주세요.';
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

// recordId는 방금 저장한 기록. 저장을 건너뛰었으면 null
async function showRanking(recordId = null) {
  const { top, myRank } = await getRanking(game.category, game.difficulty, recordId);
  $('ranking-title').textContent = `${gameLabel()} 순위`;
  $('ranking-body').replaceChildren(...top.map((record, i) => createRankingRow(record, i + 1, record.id === recordId)));
  $('ranking-table').hidden = top.length === 0;
  $('ranking-empty').hidden = top.length > 0;

  let mine = '';
  if (myRank !== null) mine = `이번 기록은 ${myRank}위입니다.`;
  if (myRank > RANKING_SIZE) mine += ` 순위표에는 ${RANKING_SIZE}위까지만 나옵니다.`;
  showNotice('ranking-mine', mine);

  showScreen('screen-ranking');
  $('ranking-title').focus();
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

$('next-button').addEventListener('click', handleNext);
$('nickname-form').addEventListener('submit', handleSave);
$('skip-button').addEventListener('click', () => showRanking());
$('retry-button').addEventListener('click', () => startGame(game.category, game.difficulty));
$('home-button').addEventListener('click', showHome);

$('quit-button').addEventListener('click', () => {
  $('quit-dialog').returnValue = ''; // Esc로 닫으면 그대로 이어서 풂
  $('quit-dialog').showModal();
});
$('quit-dialog').addEventListener('close', () => {
  if ($('quit-dialog').returnValue === 'quit') showHome();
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
renderCategories();
refreshHome();
