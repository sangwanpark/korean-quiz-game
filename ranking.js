// 순위 기록의 저장, 읽기, 정렬, 삭제. 화면 코드는 localStorage를 직접 쓰지 않고 아래 함수만 부름.
// 온라인 순위로 바꿀 때 이 파일만 고치면 되도록, 화면에서 부르는 함수는 모두 async이고 오류를 던지지 않음.
//
// 기록 하나: { id, nickname, mode, category, difficulty, score, elapsedMs, date }
// 전 과목 도전과 스피드 퀴즈의 category는 ALL_CATEGORIES('전체')
const RANKING_KEY = 'quiz-app.records';
const RANKING_SIZE = 10;
const NICKNAME_MIN = 2;
const NICKNAME_MAX = 10;

// test.html이 실제 기록을 건드리지 않도록 가짜 저장소로 바꿔 끼우는 자리
let getStorage = () => window.localStorage;

// 앞뒤 공백을 뺀 닉네임. 2~10자가 아니면 null
function cleanNickname(value) {
  const nickname = String(value).trim();
  const { length } = [...nickname]; // 이모지도 한 글자로 셈
  return length >= NICKNAME_MIN && length <= NICKNAME_MAX ? nickname : null;
}

function isValidRecord(record) {
  return record !== null && typeof record === 'object'
    && typeof record.id === 'string'
    && typeof record.nickname === 'string' && cleanNickname(record.nickname) === record.nickname
    && Object.hasOwn(MODES, record.mode)
    && (record.mode === 'category' ? CATEGORIES.includes(record.category) : record.category === ALL_CATEGORIES)
    && Object.hasOwn(DIFFICULTIES, record.difficulty)
    && Number.isFinite(record.score) && record.score >= 0 && record.score <= maxScore(record.mode, record.difficulty)
    && Number.isFinite(record.elapsedMs) && record.elapsedMs >= 0
    && typeof record.date === 'string' && !Number.isNaN(Date.parse(record.date));
}

// 난이도나 게임 모드가 생기기 전의 기록에는 그 항목이 없으므로 기본 난이도와 카테고리별 모드로 봄
function fillOldRecord(record) {
  return record !== null && typeof record === 'object'
    ? { mode: 'category', difficulty: DEFAULT_DIFFICULTY, ...record }
    : record;
}

// 저장이 막혀 있거나 값이 깨졌으면 쓸 수 있는 기록만 돌려줌
function readRecords() {
  try {
    const records = JSON.parse(getStorage().getItem(RANKING_KEY));
    return Array.isArray(records) ? records.map(fillOldRecord).filter(isValidRecord) : [];
  } catch {
    return [];
  }
}

// 점수가 높은 순 → 소요 시간이 짧은 순 → 먼저 세운 순
function compareRecords(a, b) {
  return b.score - a.score
    || a.elapsedMs - b.elapsedMs
    || Date.parse(a.date) - Date.parse(b.date);
}

// ── 화면에서 부르는 함수 ──

// 저장할 수 있는 상태인지 실제로 써 보고 확인함
async function canSaveRecords() {
  try {
    const testKey = `${RANKING_KEY}.test`;
    getStorage().setItem(testKey, '1');
    getStorage().removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

// 저장한 기록을 돌려줌. 저장하지 못했으면 null
async function saveRecord({ nickname, mode, category, difficulty, score, elapsedMs }) {
  const record = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    nickname: cleanNickname(nickname),
    mode,
    category,
    difficulty,
    score,
    elapsedMs: Math.round(elapsedMs / 100) * 100, // 화면에 보이는 0.1초 단위로 순위를 가림
    date: new Date().toISOString(),
  };
  if (!isValidRecord(record)) return null;
  try {
    getStorage().setItem(RANKING_KEY, JSON.stringify([...readRecords(), record]));
    return record;
  } catch {
    return null;
  }
}

// 상위 10개(top)와 recordId의 순위(myRank, 없으면 null)
async function getRanking({ mode, category, difficulty }, recordId = null) {
  const records = readRecords()
    .filter((record) => record.mode === mode && record.category === category && record.difficulty === difficulty)
    .sort(compareRecords);
  const index = records.findIndex((record) => record.id === recordId);
  return { top: records.slice(0, RANKING_SIZE), myRank: index === -1 ? null : index + 1 };
}

// 모든 모드와 난이도의 기록을 지움. 지우지 못했으면 false
async function clearRecords() {
  try {
    getStorage().removeItem(RANKING_KEY);
    return true;
  } catch {
    return false;
  }
}
