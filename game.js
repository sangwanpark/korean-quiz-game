// 문제 섞기와 채점 계산. 화면(DOM)은 다루지 않음.
const CATEGORIES = ['한국사', '세계사', '과학', '지리', '음악/미술', '일반상식'];
const ALL_CATEGORIES = '전체'; // 여러 카테고리가 함께 나오는 모드의 카테고리 이름
// 난이도와 화면에 보여 줄 설명, 기본 점수에 곱하는 배수. 한 판은 고른 난이도의 문제로만 이루어짐
const DIFFICULTIES = {
  '상': { hanja: '上', level: '고3수준', multiplier: 2 },
  '중': { hanja: '中', level: '고1수준', multiplier: 1.5 },
  '하': { hanja: '下', level: '중3수준', multiplier: 1 },
};
const DEFAULT_DIFFICULTY = '중';

// 게임 모드. perCategory는 카테고리마다 뽑는 문제 수, mixed면 카테고리를 섞어서 냄.
// timeLimitMs는 문제당 제한 시간이고, null이면 제한이 없음
const MODES = {
  all: { name: '전 과목 도전', perCategory: 10, mixed: false, timeLimitMs: 20000 },
  category: { name: '카테고리별', perCategory: 10, mixed: false, timeLimitMs: 20000 },
  speed: { name: '스피드 퀴즈', perCategory: 5, mixed: true, timeLimitMs: 20000 },
};

// 점수. 보너스는 모두 정답일 때만 줌
const POINTS_PER_CORRECT = 10;
const TIME_BONUS = 3;
const TIME_BONUS_LIMIT_MS = 10000; // 이 시간보다 빨리 맞혀야 시간 보너스
const NO_HINT_BONUS = 2;
const COMBO_BONUSES = { 3: 2, 5: 5, 10: 10 };
const COMBO_CYCLE = 10; // 10연속을 넘으면 13, 15, 20연속에서 다시 보너스를 줌
const HINT_REMOVE_COUNT = 2; // 힌트가 지우는 오답 보기 수

// Fisher–Yates 섞기. 원본은 그대로 두고 새 배열을 돌려줌
function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const categoriesOf = (mode, category) => (mode === 'category' ? [category] : CATEGORIES);
const countQuestions = (mode) => categoriesOf(mode).length * MODES[mode].perCategory;

// 새 판을 만듦. 카테고리마다 정해진 수만큼 뽑고 보기 순서도 섞음
function createGame(questions, { mode, category, difficulty }) {
  const { perCategory, mixed, timeLimitMs } = MODES[mode];
  const picked = categoriesOf(mode, category).flatMap((name) => (
    shuffle(questions.filter((q) => q.category === name && q.difficulty === difficulty)).slice(0, perCategory)));
  const items = (mixed ? shuffle(picked) : picked).map((q) => ({ ...q, choices: shuffle(q.choices) }));
  return { mode, category, difficulty, timeLimitMs, items, index: 0, answers: [], removedChoices: [], elapsedMs: 0 };
}

const currentQuestion = (game) => game.items[game.index];
const isAnswered = (game) => game.answers.length > game.index;
const isLastQuestion = (game) => game.index === game.items.length - 1;

// 힌트. 오답 보기를 지우고 지운 보기를 돌려줌. 이미 답했거나 힌트를 쓴 문제면 null
function useHint(game) {
  if (isAnswered(game) || game.removedChoices.length > 0) return null;
  const { choices, answer } = currentQuestion(game);
  game.removedChoices = shuffle(choices.filter((choice) => choice !== answer)).slice(0, HINT_REMOVE_COUNT);
  return game.removedChoices;
}

// 마지막으로 푼 문제부터 거꾸로 세어 이어진 정답 수
function countCombo(game) {
  const lastWrong = game.answers.findLastIndex((answer) => !answer.correct);
  return game.answers.length - 1 - lastWrong;
}

const comboBonus = (combo) => COMBO_BONUSES[((combo - 1) % COMBO_CYCLE) + 1] ?? 0;

// 정답 하나의 점수 내역
function pointsFor({ difficulty, spentMs, hintUsed, combo }) {
  return {
    base: POINTS_PER_CORRECT * DIFFICULTIES[difficulty].multiplier,
    time: spentMs < TIME_BONUS_LIMIT_MS ? TIME_BONUS : 0,
    noHint: hintUsed ? 0 : NO_HINT_BONUS,
    combo: comboBonus(combo),
  };
}
const NO_POINTS = { base: 0, time: 0, noHint: 0, combo: 0 };
const sumPoints = (points) => points.base + points.time + points.noHint + points.combo;

// 답을 확정하고 { choice, correct, timedOut, combo, points }를 돌려줌.
// 이미 답한 문제거나 힌트로 지운 보기면 아무것도 바꾸지 않고 null.
// 제한 시간이 지났으면 무엇을 골랐든 고르지 않은 것(choice: null)으로 보고 오답 처리함
function submitAnswer(game, choice, spentMs) {
  if (isAnswered(game) || game.removedChoices.includes(choice)) return null;
  const timedOut = game.timeLimitMs !== null && spentMs >= game.timeLimitMs;
  const correct = !timedOut && choice === currentQuestion(game).answer;
  const combo = correct ? countCombo(game) + 1 : 0;
  const answer = {
    choice: timedOut ? null : choice,
    correct,
    timedOut,
    combo,
    points: correct
      ? pointsFor({ difficulty: game.difficulty, spentMs, hintUsed: game.removedChoices.length > 0, combo })
      : NO_POINTS,
  };
  game.answers.push(answer);
  game.elapsedMs += timedOut ? game.timeLimitMs : spentMs;
  return answer;
}

// 다음 문제로 넘어감. 아직 답하지 않았거나 마지막 문제면 false
function goToNextQuestion(game) {
  if (!isAnswered(game) || isLastQuestion(game)) return false;
  game.index += 1;
  game.removedChoices = [];
  return true;
}

const countCorrect = (game) => game.answers.filter((answer) => answer.correct).length;
// 한 판에서 얻은 점수를 종류별로 더함. { base, time, noHint, combo }
const totalPoints = (game) => game.answers.reduce((total, { points }) => ({
  base: total.base + points.base,
  time: total.time + points.time,
  noHint: total.noHint + points.noHint,
  combo: total.combo + points.combo,
}), NO_POINTS);
const calculateScore = (game) => sumPoints(totalPoints(game));

// 모두 힌트 없이 빨리 맞혔을 때의 점수. 순위 기록이 올바른지 볼 때 씀
function maxScore(mode, difficulty) {
  return Array.from({ length: countQuestions(mode) }, (_, i) => (
    sumPoints(pointsFor({ difficulty, spentMs: 0, hintUsed: false, combo: i + 1 }))))
    .reduce((total, points) => total + points, 0);
}

// 83400 → '1분 23.4초'
function formatDuration(ms) {
  const tenths = Math.round(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = ((tenths % 600) / 10).toFixed(1);
  return minutes > 0 ? `${minutes}분 ${seconds}초` : `${seconds}초`;
}
