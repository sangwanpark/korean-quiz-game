---
description: 문제 분포를 점검하고 부족한 곳에 새 문제를 더한 뒤 검사, 백업, 보고까지 일곱 단계로 진행함
argument-hint: "[카테고리마다 더할 문제 수 1~3, 비우면 1]"
---

퀴즈 문제를 점검하고 새 문제를 더해 줘. 아래 일곱 단계를 **순서대로** 하고, 건너뛰거나 합치지 마.

입력값: "$ARGUMENTS"

- 카테고리마다 더할 문제 수야. 비어 있으면 1로 해(모두 6문제).
- 1, 2, 3이 아니면 아무것도 고치지 말고, 쓸 수 있는 값과 사용 예(`/quiz_daily 2`)만 알려 준 뒤 끝내.

## 중단 규칙

- 단계마다 끝에 있는 **통과 조건**을 확인하고, 통과했을 때만 다음 단계로 가. 단계가 끝날 때마다 `○ 1단계 통과`처럼 한 줄로 알려 줘.
- 명령이 `실패:`를 출력하거나 0이 아닌 종료 코드로 끝나거나 통과 조건에 맞지 않으면 **즉시 중단해.** 남은 단계를 하지 말고, 고쳐서 다시 시도하지도 마. 커밋과 push도 하지 마.
- `questions.js`를 고친 뒤(4단계의 추가 이후) 커밋하기 전에 중단했으면, 고친 파일을 `backups/questions-failed.js`로 복사한 다음 `git restore questions.js`로 되돌려. 1단계에서 고치던 내용이 없음을 확인했으므로 잃는 것이 없어. 1단계에서 중단했으면 되돌리지 마.
- 중단하면 맨 아래의 "오류 보고"대로 알려 주고 끝내.

## 검사 도구

검사 코드는 이 파일의 맨 끝에 있어. 옮겨 적지 말고, 프로젝트 폴더에서 Bash로 아래처럼 꺼내 실행해. `구조` 자리에 단계마다 정해진 말을 넣어. `python`이 없으면 `python3`를 써.

```bash
set -o pipefail; sed -n '/^```python/,/^```/{/^```/!p}' .claude/commands/quiz_daily.md | PYTHONUTF8=1 python - 구조
```

## 1단계. 파일 구조 읽고 이해하기

1. `CLAUDE.md`의 "문제 데이터"와 "Git 규칙"을 읽고, `study-03/quiz-app`의 최신 내용을 받아. 받지 못하거나 충돌하면 실패야.
2. `questions.js`의 맨 앞 주석과 첫 문제를 읽어.
3. 검사 도구를 `구조`로 실행해.

**통과 조건:** `questions.js`에 커밋하지 않은 변경이 없고, 모든 문제를 읽었으며 형식 문제가 없음.

## 2단계. 문제 개수와 분포 확인

검사 도구를 `분포 1`로 실행해. `1` 자리에는 카테고리마다 더할 문제 수를 넣어. 카테고리와 난이도별 개수, 정답 자리 분포, 이번에 채울 칸이 나와.

**통과 조건:** 카테고리별 개수의 합이 1단계의 전체 개수와 같음.

## 3단계. 카테고리별로 부족한 부분 파악

1. **개수:** 2단계의 `채울 칸`을 그대로 따라. 카테고리마다 문제가 가장 적은 난이도를 고른 것이고, 개수가 같으면 하, 중, 상 순서야.
2. **소재:** `questions.js`에서 모든 문제의 `question`과 `answer`를 읽고(Grep, `head_limit`은 0) 아래 분야로 나눠 세어, 카테고리마다 적은 분야를 골라. 분야는 읽고 나눈 것이라 대략의 개수라고 밝혀.

| 카테고리 | 분야 |
|---|---|
| 한국사 | 선사와 고조선, 삼국과 가야, 통일 신라와 발해, 고려, 조선 전기, 조선 후기, 개항기, 일제 강점기, 현대 |
| 세계사 | 고대 문명, 그리스와 로마, 중국과 동아시아, 인도와 서아시아, 중세 유럽, 근대 유럽과 혁명, 아메리카와 아프리카, 두 차례의 세계 대전, 현대 |
| 과학 | 물리, 화학, 생명과학, 지구과학과 천문 |
| 지리 | 한국 지리, 세계의 나라와 도시, 자연환경, 인구와 도시, 경제와 자원 |
| 음악/미술 | 서양 음악, 국악, 대중음악과 공연, 음악 이론과 악기, 서양 미술, 한국 미술, 건축과 조각, 사진과 현대 미술, 미술 기법 |
| 일반상식 | 정치와 법, 경제, 문학, 철학과 사회, 스포츠, 생활과 언어 |

**통과 조건:** 여섯 카테고리 모두 채울 난이도와 소재 분야가 정해짐.

## 4단계. 중복을 확인하고 추가하기

1. `.claude/commands/quiz-add.md`의 "문제 만들기"와 "검증하기"대로 후보를 만들어. 정답과 해설은 서로 다른 출처 2개 이상을 실제로 열어 확인해.
2. 후보를 `backups/candidates.json`에 배열로 저장해. `id`는 적지 않아. 검사 도구가 붙여.

   ```json
   [{ "category": "과학", "difficulty": "중", "question": "…은 무엇일까요?", "choices": ["보기", "보기", "보기", "보기"], "answer": "보기 중 하나와 똑같은 글자", "explanation": "한두 문장", "source": "실제로 열어 확인한 자료" }]
   ```

3. 검사 도구를 `중복 1`로 실행해. `1`은 2단계와 같은 수야.
4. `읽고 판단`으로 나온 문제는 직접 읽어서, 같은 사실을 묻거나 반대로 묻는 것이면 중복으로 봐.
5. 중복이거나 자료로 확인하지 못한 후보는 **아직 파일에 넣기 전이므로** 버리고 다른 소재로 바꿔 3번부터 다시 해. 한 칸에 바꾸는 것은 세 번까지이고, 그래도 안 되면 실패야. 버린 후보와 까닭은 적어 뒀다가 보고해. 검사 도구가 `실패:`를 내도 이 경우만은 바로 중단하지 않아.
6. 중복이 없으면 검사 도구를 `추가 1`로 실행해.

**통과 조건:** 중복이 없고, 도구가 계획한 수만큼 추가했다고 나옴.

## 5단계. 추가한 뒤 형식 검증

1. 검사 도구를 `형식`으로 실행해. 문제 전체의 형식과, 예전 문제가 하나도 바뀌지 않았는지를 함께 봐.
2. `CLAUDE.md`의 "실행과 확인"대로 `test.html`을 열어. 내장 브라우저가 없으면 설치된 Playwright로 열어. 브라우저가 예전 `questions.js`를 기억하지 않게 새로 받아.

**통과 조건:** 둘 다 모두 통과하고, `test.html`의 '현재 ○개'가 1단계의 개수 + 추가한 수와 같음.

## 6단계. 전체 데이터 백업

검사 도구를 `백업`으로 실행해. 추가하기 전과 추가한 뒤의 `questions.js`를 `backups/`에 저장하고, 원본과 똑같은지 다시 읽어 확인해. 예전 백업은 지우지 마.

**통과 조건:** 두 파일이 모두 원본과 같음.

## 7단계. 올리고 상세 보고

`CLAUDE.md`의 "Git 규칙"대로 `questions.js`만 커밋하고 push해. push가 거절되면 강제로 밀어 넣지 말고, 이 단계의 실패로 보고해.

그다음 아래를 순서대로 보고해.

1. **결론:** 성공 여부, 추가한 문제 수, 전체 문제 수.
2. **단계별 결과:** 단계, 결과(○, ✕), 확인한 값을 표로.
3. **분포 변화:** 카테고리와 난이도별로 추가 전 → 추가 후.
4. **부족했던 부분:** 고른 분야와 까닭.
5. **추가한 문제:** `id`, 질문, 보기, 정답, 해설, 확인한 자료 링크.
6. **버린 후보:** 소재와 까닭. 없으면 없다고 적어.
7. **백업과 커밋:** 백업 파일 이름, 커밋 번호, 공개 사이트 반영을 확인했는지.
8. **한계:** `backups/`는 GitHub에 올라가지 않아서, 클라우드에서 실행했으면 작업 공간과 함께 사라져. 오래 남는 것은 GitHub의 커밋 기록이야. 순위 기록은 각자의 브라우저에 있어 이 백업에 들어 있지 않아(`/quiz-leaderboard 백업`). 확인하지 못한 것이 있으면 함께 밝혀.

## 오류 보고

1. **멈춘 단계**와 통과한 단계, 하지 않은 단계.
2. **오류 내용:** 명령의 출력을 바꾸지 말고 그대로.
3. **원인:** 확인한 사실과 추측을 나눠서.
4. **파일 상태:** `git status` 결과, `questions.js`를 되돌렸는지, 공개 사이트에 올라간 것이 있는지.
5. **고치는 방법:** 제안만 하고, 고칠지 물어봐.

## 검사 코드

```python
import ast, difflib, json, os, re, subprocess, sys, time
from collections import Counter

FILE, FOLDER = 'questions.js', 'backups'
CANDIDATES = FOLDER + '/candidates.json'
PREFIX = {'한국사': 'history', '세계사': 'world', '과학': 'science', '지리': 'geography', '음악/미술': 'arts', '일반상식': 'general'}
LEVELS = ['하', '중', '상']
FIELDS = ['id', 'category', 'difficulty', 'question', 'choices', 'answer', 'explanation', 'source']
MINIMUM = 40  # 칸마다 있어야 하는 최소 문제 수

def fail(*lines):
    print('실패:', *lines, sep='\n- ')
    sys.exit(1)

def git(*args):
    result = subprocess.run(['git', *args], capture_output=True)
    if result.returncode: fail('git ' + ' '.join(args), result.stderr.decode('utf-8', 'replace').strip())
    return result.stdout

def parse(data):
    text = data.decode('utf-8').replace('\r\n', '\n')
    items = []
    for block in re.findall(r'\n  \{\n(.*?)\n  \},', text, re.S):
        try:
            items.append({m[1]: ast.literal_eval(m[2]) for m in re.finditer(r'^    (\w+): (.*),$', block, re.M)})
        except (SyntaxError, ValueError):
            fail('읽을 수 없는 문제가 있음', block)
    if not items or len(items) != len(re.findall(r'^\s*id: ', text, re.M)): fail('형식이 달라 읽지 못한 문제가 있음')
    return items

def read(path):
    with open(path, 'rb') as file: return file.read()

def flat(value): return re.sub(r'\s+', '', value)

# 정답이 다른 질문에 나오는지 봄. '물'처럼 한 글자인 정답은 우연히 겹치므로 뺌
def shown_in(q, question): return len(flat(q['answer'])) > 1 and flat(q['answer']) in question

# 문제 하나의 형식을 검사함
def check(q, name, fields):
    if not isinstance(q, dict): return [f'{name}: 문제의 형식이 아님']
    wrong = [f for f in fields if not (isinstance(q.get(f), str) and q[f].strip() or f == 'choices' and isinstance(q.get(f), list))]
    if wrong or set(q) != set(fields): return [f'{name}: 빠졌거나 잘못된 항목 {wrong or sorted(set(q) ^ set(fields))}']
    if any(not isinstance(c, str) or not c.strip() for c in q['choices']): return [f'{name}: 빈 보기가 있음']
    found = []
    if q['category'] not in PREFIX: found.append(f'{name}: 모르는 카테고리')
    elif 'id' in fields and not re.fullmatch(PREFIX[q['category']] + r'-\d+', q['id']): found.append(f'{name}: id와 카테고리가 다름')
    if q['difficulty'] not in LEVELS: found.append(f'{name}: 모르는 난이도')
    if len(q['choices']) != 4 or len({flat(c) for c in q['choices']}) != 4: found.append(f'{name}: 보기가 서로 다른 4개가 아님')
    if q['answer'] not in q['choices']: found.append(f'{name}: 정답이 보기에 없음')
    return found

def check_all(items):
    found = [p for q in items for p in check(q, q.get('id', '(id 없음)'), FIELDS)]
    for field in ('id', 'question'):
        counts = Counter(flat(q.get(field, '')) for q in items)
        found += [f'{field}가 겹침: {value}' for value, count in counts.items() if count > 1]
    return found

def cells(items): return Counter((q['category'], q['difficulty']) for q in items)

# 카테고리마다 가장 적은 난이도부터 size개를 채움
def make_plan(items, size):
    counts, plan = cells(items), Counter()
    for category in PREFIX:
        for _ in range(size):
            level = min(LEVELS, key=lambda d: counts[category, d])
            counts[category, level] += 1
            plan[category, level] += 1
    return plan

def show(plan): return ', '.join(f'{c} {d} {n}개' for (c, d), n in plan.items())

def read_size():
    if len(sys.argv) < 3 or sys.argv[2] not in ('1', '2', '3'): fail('카테고리마다 더할 문제 수는 1, 2, 3 가운데 하나')
    return int(sys.argv[2])

def read_candidates():
    try: found = json.loads(read(CANDIDATES).decode('utf-8'))
    except (OSError, ValueError) as error: fail(f'{CANDIDATES}를 읽지 못함', error)
    if not isinstance(found, list): fail(f'{CANDIDATES}가 배열이 아님')
    return found

def check_candidates(items, plan):
    candidates, fields, problems, notes = read_candidates(), FIELDS[1:], [], []
    for number, q in enumerate(candidates, 1):
        problems += check(q, f'후보 {number}', fields)
    if problems: fail(*problems)
    if cells(candidates) != plan: fail(f'계획: {show(plan)}', f'후보: {show(cells(candidates))}')
    pool = [(q['id'], q) for q in items]
    for number, q in enumerate(candidates, 1):
        name = f'후보 {number}({q["answer"]})'
        if '확인 필요' in q['source']: problems.append(f'{name}: 출처를 확인하지 않음')
        if flat(q['answer']) in flat(q['question']): problems.append(f'{name}: 질문에 정답이 드러남')
        for other, old in pool:
            a, b = flat(q['question']), flat(old['question'])
            if a == b: problems.append(f'{name}: {other}와 질문이 같음')
            elif flat(q['answer']) == flat(old['answer']): problems.append(f'{name}: {other}와 정답이 같음 - {old["question"]}')
            elif shown_in(q, b) or shown_in(old, a) or difflib.SequenceMatcher(None, a, b).ratio() >= 0.7:
                notes.append(f'{name}: {other} {old["question"]} → {old["answer"]}')
        pool.append((f'후보 {number}', q))
    print('읽고 판단:', *(notes or ['없음']), sep='\n- ')
    if problems: fail(*problems)
    return candidates

def quote(value): return "'" + value.replace('\\', '\\\\').replace("'", "\\'") + "'"

def insert(items, candidates):
    data = read(FILE)
    newline = '\r\n' if b'\r\n' in data else '\n'
    lines = data.decode('utf-8').replace('\r\n', '\n').split('\n')
    for q in candidates:
        prefix = PREFIX[q['category']]
        numbers = [int(old['id'].split('-')[1]) for old in items if old['category'] == q['category']]
        q = {'id': f'{prefix}-{max(numbers) + 1}', **q}
        items.append(q)
        block = ['  {']
        for field in FIELDS:
            value = '[' + ', '.join(map(quote, q[field])) + ']' if field == 'choices' else quote(q[field])
            block.append(f'    {field}: {value},')
        last = max(i for i, line in enumerate(lines) if line == f"    category: '{q['category']}',")
        end = lines.index('  },', last) + 1
        lines[end:end] = block + ['  },']
        print('추가:', q['id'], q['difficulty'], q['question'])
    with open(FILE, 'wb') as file: file.write(newline.join(lines).encode('utf-8'))

mode = sys.argv[1] if len(sys.argv) > 1 else ''
if mode not in ('구조', '분포', '중복', '추가', '형식', '백업'): fail('구조, 분포, 중복, 추가, 형식, 백업 가운데 하나를 적어야 함')
items = parse(read(FILE))

if mode in ('구조', '분포', '중복', '추가') and git('status', '--porcelain', '--', FILE).strip():
    fail(f'{FILE}에 커밋하지 않은 변경이 있음')
if mode in ('구조', '형식'):
    problems = check_all(items)
    if problems: fail(*problems)

if mode == '구조':
    print(f'통과: 문제 {len(items)}개, 항목 {", ".join(FIELDS)}')
elif mode == '분포':
    size, counts = read_size(), cells(items)
    print('카테고리 | ' + ' | '.join(LEVELS) + ' | 합계')
    for category in PREFIX:
        row = [counts[category, d] for d in LEVELS]
        print(category, *row, sum(row), sep=' | ')
    print('정답 자리:', ', '.join(f'{i + 1}번 {n}개' for i, n in sorted(Counter(q['choices'].index(q['answer']) for q in items).items())))
    short = [f'{c} {d} {MINIMUM - counts[c, d]}개' for c in PREFIX for d in LEVELS if counts[c, d] < MINIMUM]
    print(f'최소 {MINIMUM}개에 모자란 칸:', ', '.join(short) or '없음')
    print('채울 칸:', show(make_plan(items, size)))
    if sum(counts.values()) != len(items): fail('개수의 합이 다름')
    print(f'통과: 합계 {len(items)}개')
elif mode in ('중복', '추가'):
    candidates = check_candidates(items, make_plan(items, read_size()))
    if mode == '추가': insert(items, candidates)
    print(f'통과: 후보 {len(candidates)}개', '추가함' if mode == '추가' else '중복 없음')
else:
    before = parse(git('show', f'HEAD:{FILE}'))
    ids = {q['id'] for q in before}
    added = [q for q in items if q['id'] not in ids]
    if [q for q in items if q['id'] in ids] != before: fail('예전 문제가 바뀌거나 사라짐')
    if [{f: q[f] for f in FIELDS[1:]} for q in sorted(added, key=lambda q: list(PREFIX).index(q['category']))] != sorted(read_candidates(), key=lambda q: list(PREFIX).index(q['category'])):
        fail('추가된 문제가 후보와 다름')
    if not added: fail('추가된 문제가 없음')
    if mode == '형식':
        print(f'통과: {len(before)}개 → {len(items)}개, 추가 {", ".join(q["id"] for q in added)}')
    else:
        stamp = time.strftime('%Y%m%d-%H%M%S')
        for name, data in (('before', git('show', f'HEAD:{FILE}')), ('after', read(FILE))):
            path = f'{FOLDER}/questions-{stamp}-{name}.js'
            with open(path, 'xb') as file: file.write(data)
            if read(path) != data: fail(f'{path}가 원본과 다름')
            print(f'백업: {path} (문제 {len(parse(read(path)))}개, {os.path.getsize(path)}바이트)')
        print('통과: 두 파일 모두 원본과 같음')
```
