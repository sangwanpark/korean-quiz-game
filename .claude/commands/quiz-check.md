---
description: 문제의 정답이 정확한지 검증함. 아무것도 적지 않으면 모든 문제를 봄
argument-hint: "[한국사 | 세계사 | 과학 | 지리 | 음악/미술 | 일반상식] [상 | 중 | 하]"
---

`questions.js`에 있는 문제의 정답이 정확한지 검증해 줘. 찾아서 알려 주기만 하고 파일은 고치지 마.

## 검증할 범위

입력값: "$ARGUMENTS"

- 비어 있으면 모든 문제를 검증해.
- 카테고리(`한국사`, `세계사`, `과학`, `지리`, `음악/미술`, `일반상식`)나 난이도(`상`, `중`, `하`)를 적었으면 그 문제만 검증해. 둘 다 적거나 하나만 적을 수 있어.
- 그 밖의 값이 있으면 검증하지 말고, 쓸 수 있는 값과 사용 예(`/quiz-check 과학 상`)만 알려 준 뒤 끝내.

## 1. 형식 검사

프로젝트 폴더에서 Bash로 아래 코드를 실행해. 마지막 두 값에는 카테고리와 난이도를 넣고, 정하지 않은 것은 `전체`로 둬. 형식 검사는 늘 모든 문제를 보고, 문제 목록은 고른 범위만 나와.

```bash
PYTHONIOENCODING=utf-8 python - "전체" "전체" <<'EOF'
import ast, re, sys
from collections import Counter

PREFIX = {'한국사': 'history', '세계사': 'world', '과학': 'science', '지리': 'geography', '음악/미술': 'arts', '일반상식': 'general'}
FIELDS = ['id', 'category', 'difficulty', 'question', 'choices', 'answer', 'explanation', 'source']
text = open('questions.js', encoding='utf-8').read()
items = []
for block in re.findall(r"\n  \{\n(.*?)\n  \},", text, re.S):
    items.append({m[1]: ast.literal_eval(m[2]) for m in re.finditer(r"^    (\w+): (.*),", block, re.M)})

problems = []
if len(items) != len(re.findall(r"^\s*id: ", text, re.M)):
    problems.append('형식이 달라 읽지 못한 문제가 있음')
ids = Counter(q.get('id') for q in items)
questions = Counter(q.get('question') for q in items)
for q in items:
    name = q.get('id', '(id 없음)')
    missing = [field for field in FIELDS if not q.get(field)]
    if missing:
        problems.append(f'{name}: 빠진 항목 {missing}')
        continue
    if ids[name] > 1: problems.append(f'{name}: id가 겹침')
    if questions[q['question']] > 1: problems.append(f'{name}: 질문이 겹침')
    if q['category'] not in PREFIX: problems.append(f'{name}: 모르는 카테고리')
    elif not re.fullmatch(PREFIX[q['category']] + r'-\d+', name): problems.append(f'{name}: id와 카테고리가 다름')
    if q['difficulty'] not in ('상', '중', '하'): problems.append(f'{name}: 모르는 난이도')
    if len(q['choices']) != 4 or len(set(q['choices'])) != 4: problems.append(f'{name}: 보기가 서로 다른 4개가 아님')
    if q['answer'] not in q['choices']: problems.append(f'{name}: 정답이 보기에 없음')
    if q['answer'] in q['question']: problems.append(f'{name}: 질문에 정답 글자가 있음(정답이 드러나는지 읽고 판단)')
    if '확인 필요' in q['source']: problems.append(f'{name}: 출처 확인 필요')

category, difficulty = sys.argv[1:3]
picked = [q for q in items if category in ('전체', q.get('category')) and difficulty in ('전체', q.get('difficulty'))]
print(f'모든 문제 {len(items)}개, 검증할 문제 {len(picked)}개')
print('형식 문제:', *(problems or ['없음']), sep='\n- ')
for q in picked:
    print(q['id'], q['difficulty'], q['question'], ' / '.join(q['choices']), '정답: ' + q['answer'], q['explanation'], sep=' | ')
EOF
```

출력이 길어 잘리면 카테고리와 난이도를 바꿔 가며 나눠 실행하고, 빠뜨린 문제가 없는지 개수로 확인해.

## 2. 내용 검토

목록의 문제를 **하나도 건너뛰지 말고** 읽으면서 아래를 봐.

1. 적힌 정답이 사실인가? 계산 문제는 직접 계산해.
2. 다른 보기도 정답이 될 수 있는가?
3. 해설이 사실이고 정답과 맞는가?
4. 시간이 지나 답이 바뀔 수 있거나 견해가 갈리는가?

조금이라도 의심스러우면 `의심`으로 따로 적어 둬.

## 3. 자료로 확인

`의심` 문제는 기억으로 결론 내지 말고, 서로 다른 출처 2개 이상을 실제로 열어 확인해. 검색 결과의 요약만 본 것은 확인한 것으로 치지 마. 확인 결과는 셋 중 하나야.

- `✕ 틀림`: 자료에서 정답이나 해설이 틀렸음을 확인함
- `△ 보완 필요`: 정답은 맞지만 기준이 빠졌거나 다른 답도 될 수 있음
- `○ 맞음`: 자료에서 맞음을 확인함

자료를 찾지 못했으면 `확인 못 함`이라고 적어.

## 보여 주는 방법

1. 첫 줄에 검증한 범위와 문제 수, 틀림, 보완 필요, 확인 못 함의 개수를 적어.
2. 형식 검사 결과를 적어.
3. `✕ 틀림`과 `△ 보완 필요`를 표로 보여 줘. 열은 id, 질문, 지금 정답, 문제점, 고칠 내용, 확인한 자료 링크야. 없으면 없다고 적어.
4. 의심했지만 맞았던 문제는 id와 확인한 자료만 짧게 적어.
5. **자료를 열어 확인한 문제 수**와 **읽고 판단만 한 문제 수**를 나눠서 밝혀. 읽고 판단만 한 것을 자료로 검증했다고 말하지 마.
6. 고칠 것이 있으면 고칠지 물어봐.
