---
description: 문제 구성과 저장된 게임 기록의 통계를 보여 줌
argument-hint: "[문제 | 기록]"
---

퀴즈 게임의 통계를 정리해 줘. 보여 주기만 하고 파일과 기록은 고치지 마.

입력값: "$ARGUMENTS"

- 비어 있으면 문제 통계와 기록 통계를 모두 보여 줘.
- `문제`면 문제 통계만, `기록`이면 기록 통계만 보여 줘.
- 그 밖의 값이면 쓸 수 있는 값과 사용 예(`/quiz-stats 기록`)만 알려 준 뒤 끝내.

## 준비

1. 내장 브라우저에서 `preview_start`로 `quiz-app`을 띄우고 `http://127.0.0.1:8766/`을 열어.
2. `javascript_tool`로 `await fetch('questions.js', { cache: 'reload' }); location.reload();`를 실행해. 브라우저가 예전 문제를 기억하고 있을 수 있어.
3. 페이지가 다시 열리면 아래 코드를 실행해. 값을 읽기만 하는 코드야.

## 문제 통계

```js
CATEGORIES.map((category) => ({
  category,
  counts: Object.keys(DIFFICULTIES).map((difficulty) => (
    [difficulty, QUESTIONS.filter((q) => q.category === category && q.difficulty === difficulty).length])),
}));
```

- 카테고리가 행, 난이도가 열인 표로 보여 주고 합계도 적어.
- 칸마다 40개 이상인지 봐. 모자라면 몇 개가 모자라는지 알려 줘.

## 기록 통계

```js
const records = readRecords();
const raw = JSON.parse(getStorage().getItem(RANKING_KEY) ?? '[]');
const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const groups = Object.groupBy(records, (r) => [courseName(r), r.difficulty].join(' · '));
const days = Object.groupBy(records, (r) => new Date(r.date).toLocaleDateString('ko-KR'));
({
  total: records.length,
  unreadable: Array.isArray(raw) ? raw.length - records.length : '값이 깨짐',
  players: new Set(records.map((r) => r.nickname)).size,
  groups: Object.entries(groups).map(([name, list]) => ({
    name,
    plays: list.length,
    best: Math.max(...list.map((r) => r.score)),
    averageScore: Math.round(average(list.map((r) => r.score)) * 10) / 10,
    maxScore: maxScore(list[0].mode, list[0].difficulty),
    averageSeconds: Math.round(average(list.map((r) => r.elapsedMs)) / 100) / 10,
  })),
  days: Object.entries(days).map(([day, list]) => [day, list.length]),
});
```

코드가 오류로 멈추면 저장된 값이 깨진 것이니 `/quiz-leaderboard 점검`을 권해.

- 전체 기록 수와 닉네임 수를 먼저 적어.
- 게임과 난이도별로 판 수, 최고 점수, 평균 점수, 만점, 평균 소요 시간을 표로 보여 줘.
- 날짜별 판 수를 최근 7일치만 보여 줘.
- 기록이 5개보다 적은 묶음은 평균을 믿기 어렵다고 밝혀.
- 기록이 없으면 없다고만 적고, 숫자를 지어내지 마.

## 함께 밝힐 것

- **내장 브라우저의 `127.0.0.1:8766`에 저장된 기록만** 셌다는 것. 사용자가 쓰는 Chrome이나 휴대폰, 공개 사이트, `index.html`을 더블클릭해서 연 게임의 기록은 따로 저장되어 여기서 읽을 수 없어.
- 닉네임을 적어 저장한 판만 기록에 남는다는 것. 문제별 정답률과 힌트 사용 횟수는 저장하지 않으므로 통계에 없어.
