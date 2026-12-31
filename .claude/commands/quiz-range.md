---
description: 정한 범위의 문제를 검토해 난이도와 정답 분포를 보여 줌
argument-hint: "[시작 번호] [끝 번호]"
---

`questions.js`의 $0번부터 $1번까지 문제를 검토해서 난이도와 정답 분포를 보여 줘. 보여 주기만 하고 파일은 고치지 마.

여기서 번호는 `questions.js`에 적힌 순서야. 맨 처음 문제가 1번이고, `id`의 숫자와는 달라.

## 세는 방법

직접 세지 말고 프로젝트 폴더에서 Bash로 아래 코드를 그대로 실행해. 범위가 잘못됐다고 나오면 그 안내와 사용 예(`/quiz-range 1 40`)만 알려 주고 끝내.

```bash
PYTHONIOENCODING=utf-8 python - "$0" "$1" <<'EOF'
import ast, re, sys
from collections import Counter

text = open('questions.js', encoding='utf-8').read()
items = []
for block in re.findall(r"\n  \{\n(.*?)\n  \},", text, re.S):
    items.append({m[1]: ast.literal_eval(m[2]) for m in re.finditer(r"^    (\w+): (.*),", block, re.M)})

try:
    start, end = int(sys.argv[1]), int(sys.argv[2])
    assert 1 <= start <= end <= len(items)
except (ValueError, AssertionError):
    sys.exit(f'범위가 잘못됐습니다. 1부터 {len(items)} 사이에서 시작 번호와 끝 번호를 차례로 적어 주세요.')

picked = list(enumerate(items, 1))[start - 1:end]
def show(name, counter, keys):
    print(name, ' / '.join(f'{key} {counter[key]}개({counter[key] / len(picked):.0%})' for key in keys))

positions = [q['choices'].index(q['answer']) + 1 if q['answer'] in q['choices'] else 0 for _, q in picked]
print(f'{start}~{end}번, 모두 {len(picked)}개')
show('카테고리:', Counter(q['category'] for _, q in picked), ['한국사', '세계사', '과학', '지리', '음악/미술', '일반상식'])
show('난이도:', Counter(q['difficulty'] for _, q in picked), ['상', '중', '하'])
show('정답 위치:', Counter(positions), [1, 2, 3, 4])
longest = run = 1
for before, after in zip(positions, positions[1:]):
    run = run + 1 if before == after else 1
    longest = max(longest, run)
print('같은 위치가 이어진 최대 개수:', longest)
print('정답이 보기에 없는 문제:', ', '.join(q['id'] for (_, q), p in zip(picked, positions) if p == 0) or '없음')
if len(picked) <= 50:
    for (number, q), position in zip(picked, positions):
        print(number, q['id'], q['difficulty'], f'{position}번', q['answer'], q['question'], sep=' | ')
EOF
```

## 보여 주는 방법

1. 첫 줄에 검토한 범위와 문제 수, 카테고리별 개수를 적어.
2. 난이도 분포를 표로 보여 줘. 열은 난이도, 개수, 비율이야.
3. 정답 분포를 표로 보여 줘. 열은 정답 위치(1~4번 보기), 개수, 비율이야.
4. 범위가 50문제 이하면 문제 목록을 표로 보여 줘. 열은 번호, id, 난이도, 정답 위치, 정답, 질문이야. 50문제가 넘으면 목록은 빼고 요약만 보여 줘.
5. 마지막에 검토 의견을 짧게 적어.
   - 난이도가 한쪽으로 몰렸는지. 문제는 카테고리와 난이도별로 모여 있을 수 있으니, 좁은 범위에서 몰린 것은 잘못이 아니야. 전체 기준은 카테고리마다 상, 중, 하 40개 이상씩이야.
   - 정답 위치가 한쪽으로 몰렸는지. 고르면 25%씩이고, 20문제 이상에서 한 위치가 40%를 넘거나 10%보다 적으면 알려 줘. 20문제보다 적으면 우연히 몰리기 쉽다고 밝혀. 게임에서는 보기를 판마다 섞으므로 플레이에는 영향이 없다는 것도 함께 알려 줘.
   - 목록을 보여 줬다면, 적힌 난이도와 문제의 실제 수준이 맞지 않아 보이는 문제. 상은 고3, 중은 고1, 하는 중3 수준이야. 없으면 없다고 적어.
   - 정답이 보기에 없는 문제가 있으면 고쳐야 한다고 분명히 알려 줘.
