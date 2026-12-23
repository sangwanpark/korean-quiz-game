// 문제 섞기와 채점 계산. 화면(DOM)은 다루지 않음.
const CATEGORIES = ['한국사', '과학', '지리', '일반상식'];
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

// 새 판을 만듦. 문제 순서와 보기 순서를 모두 섞음
function createGame(questions, category) {
  const items = shuffle(questions.filter((q) => q.category === category))
    .slice(0, QUESTIONS_PER_GAME)
    .map((q) => ({ ...q, choices: shuffle(q.choices) }));
  return { category, items, index: 0, answers: [], elapsedMs: 0 };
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
