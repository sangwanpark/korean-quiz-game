// 문제 섞기와 채점 계산. 화면(DOM)은 다루지 않음.
const CATEGORIES = ['한국사', '과학', '지리', '일반상식'];
// 난이도와 화면에 보여 줄 설명. 한 판은 고른 난이도의 문제로만 이루어짐
const DIFFICULTIES = { '상': '고3 수준', '중': '고1 수준', '하': '중3 수준' };
const DEFAULT_DIFFICULTY = '중';
const QUESTIONS_PER_GAME = 10;
const POINTS_PER_CORRECT = 10;

// Fisher–Yates 섞기. 원본은 그대로 두고 새 배열을 돌려줌
function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 새 판을 만듦. 고른 카테고리와 난이도에서 10문제를 뽑고 보기 순서도 섞음
function createGame(questions, category, difficulty) {
  const pool = questions.filter((q) => q.category === category && q.difficulty === difficulty);
  const items = shuffle(pool).slice(0, QUESTIONS_PER_GAME).map((q) => ({ ...q, choices: shuffle(q.choices) }));
  return { category, difficulty, items, index: 0, answers: [], elapsedMs: 0 };
}

const currentQuestion = (game) => game.items[game.index];
const isAnswered = (game) => game.answers.length > game.index;
const isLastQuestion = (game) => game.index === game.items.length - 1;

// 답을 확정하고 { choice, correct }를 돌려줌. 이미 답한 문제면 아무것도 바꾸지 않고 null
function submitAnswer(game, choice, spentMs) {
  if (isAnswered(game)) return null;
  const answer = { choice, correct: choice === currentQuestion(game).answer };
  game.answers.push(answer);
  game.elapsedMs += spentMs;
  return answer;
}

// 다음 문제로 넘어감. 아직 답하지 않았거나 마지막 문제면 false
function goToNextQuestion(game) {
  if (!isAnswered(game) || isLastQuestion(game)) return false;
  game.index += 1;
  return true;
}

const countCorrect = (game) => game.answers.filter((answer) => answer.correct).length;
const calculateScore = (game) => countCorrect(game) * POINTS_PER_CORRECT;

// 83400 → '1분 23.4초'
function formatDuration(ms) {
  const tenths = Math.round(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = ((tenths % 600) / 10).toFixed(1);
  return minutes > 0 ? `${minutes}분 ${seconds}초` : `${seconds}초`;
}
