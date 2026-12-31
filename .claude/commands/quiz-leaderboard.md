---
description: 순위를 보고, 점검하고, 백업, 복원, 삭제, 초기화함
argument-hint: "[보기 | 점검 | 백업 | 복원 파일 | 삭제 닉네임 | 초기화]"
---

퀴즈 게임의 순위 기록을 관리해 줘.

입력값: "$ARGUMENTS"

| 입력 | 하는 일 |
|---|---|
| (비어 있음), `보기` | 기록이 있는 모든 게임과 난이도의 순위 |
| `보기 과학 상` | 적은 게임이나 난이도의 순위만. 게임은 `전 과목 도전`, `스피드 퀴즈`, 카테고리 이름 |
| `점검` | 깨지거나 겹친 기록 찾기 |
| `백업` | 기록을 `backups/` 폴더에 파일로 저장 |
| `복원 파일이름` | 백업 파일의 기록을 지금 기록에 합침 |
| `삭제 닉네임` | 그 닉네임의 기록을 모두 지움 |
| `초기화` | 모든 기록을 지움 |

다른 값이면 아무것도 하지 말고 위 표만 보여 준 뒤 끝내.

## 꼭 지킬 것

- **삭제, 초기화, 복원은 두 단계로 해.** 먼저 백업하고, 무엇이 몇 개 바뀌는지 보여 준 뒤 해도 되는지 물어보고 끝내. 사용자가 그러라고 답한 다음에만 실행해. 입력값에 "확인"이나 "바로"가 있어도 물어봐. 백업에 실패하면 진행하지 마.
- 점수, 시간, 날짜, 닉네임을 고치거나 가짜 기록을 만들지 마.
- `ranking.js`, `questions.js` 등 게임 파일은 고치지 마.
- `backups/`에는 닉네임이 들어 있어. 저장소가 공개되어 있으니 커밋하지 마.

## 준비

내장 브라우저에서 `preview_start`로 `quiz-app`을 띄우고 `http://127.0.0.1:8766/`을 연 뒤, 아래 코드를 `javascript_tool`로 실행해.

## 보기

```js
const boards = [];
for (const course of COURSES) {
  for (const difficulty of Object.keys(DIFFICULTIES)) {
    const { top } = await getRanking({ ...course, difficulty });
    if (top.length > 0) {
      boards.push({
        name: [courseName(course), difficulty].join(' · '),
        top: top.map((r, i) => [i + 1, r.nickname, r.score, r.elapsedMs / 1000, r.date]),
      });
    }
  }
}
boards;
```

게임과 난이도마다 표로 보여 줘. 열은 순위, 닉네임, 점수, 시간(초), 날짜야. 상위 10개까지만 나와.

## 점검

```js
const text = getStorage().getItem(RANKING_KEY);
let raw = null;
try { raw = JSON.parse(text ?? '[]'); } catch { /* 깨진 값은 null로 둠 */ }
const list = Array.isArray(raw) ? raw : [];
const valid = readRecords();
({
  readable: Array.isArray(raw),
  total: list.length,
  valid: valid.length,
  broken: list.filter((r) => !isValidRecord(fillOldRecord(r))),
  repeatedIds: valid.map((r) => r.id).filter((id, i, ids) => ids.indexOf(id) !== i),
  future: valid.filter((r) => Date.parse(r.date) > Date.now()).map((r) => r.id),
});
```

- `broken`은 게임이 무시하는 기록이야. 닉네임 길이, 만점보다 높은 점수, 모르는 난이도처럼 까닭을 적어.
- 게임에서 다음 기록을 저장하면 깨진 기록은 사라져. 남겨야 하면 먼저 백업하라고 알려 줘.
- 찾기만 하고 고치지 마.

## 백업

1. `getStorage().getItem(RANKING_KEY)`의 값을 읽어. `null`이면 백업할 기록이 없다고 알리고 끝내.
2. 읽은 글자를 **그대로** `backups/records-날짜-시각.json`에 저장해(예: `records-20260101-0930.json`). 이미 있는 파일은 덮어쓰지 마.
3. 저장한 파일을 다시 읽어 기록 수가 같은지 확인하고, 파일 이름과 기록 수를 알려 줘.

## 복원

1. `backups/`에서 파일을 읽어. 파일 이름이 없으면 있는 백업의 목록만 보여 주고 끝내.
2. 지금 기록을 백업해. 기록이 없으면 이 단계는 건너뛰어.
3. 아래 코드의 `[]` 자리에 파일의 배열을 넣어 실행하고, 더해질 수를 알려 준 뒤 물어봐. 같은 `id`는 한 번만 남아.
4. 허락을 받으면 `apply`를 `true`로 바꿔 다시 실행해.

```js
const apply = false;
const backup = [];
const current = readRecords();
const ids = new Set(current.map((r) => r.id));
const added = backup.map(fillOldRecord).filter((r) => isValidRecord(r) && !ids.has(r.id) && ids.add(r.id));
if (apply) getStorage().setItem(RANKING_KEY, JSON.stringify([...current, ...added]));
({ apply, before: current.length, added: added.length, skipped: backup.length - added.length, now: readRecords().length });
```

## 삭제

닉네임이 없으면 닉네임을 적어 달라고 하고 끝내. 아래 코드의 `''` 자리에 닉네임을 넣고, 따옴표나 역슬래시가 있으면 앞에 `\`를 붙여. 글자가 똑같은 닉네임만 지워. 먼저 `apply`를 `false`로 실행해 지울 기록을 보여 주고, 허락을 받으면 `true`로 바꿔 실행해.

```js
const apply = false;
const nickname = '';
const current = readRecords();
const removed = current.filter((r) => r.nickname === nickname);
if (apply) getStorage().setItem(RANKING_KEY, JSON.stringify(current.filter((r) => r.nickname !== nickname)));
({ apply, removed: removed.map((r) => [courseName(r), r.difficulty, r.score, r.date]), now: readRecords().length });
```

## 초기화

지울 기록 수를 알려 주고 물어봐. 허락을 받으면 `await clearRecords()`를 실행하고, `readRecords().length`가 0인지 확인해.

## 함께 밝힐 것

**내장 브라우저의 `127.0.0.1:8766`에 저장된 기록만** 다룬다는 것을 마지막에 적어. 사용자가 쓰는 Chrome이나 휴대폰, 공개 사이트, `index.html`을 더블클릭해서 연 게임의 기록은 따로 저장되어 여기서 읽거나 지울 수 없어. 그 기록은 게임의 [기록 초기화]로 지울 수 있어.
