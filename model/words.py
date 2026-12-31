from collections import Counter, defaultdict
from pathlib import Path

lines = Path(__file__).with_name("corpus.txt").read_text(encoding="utf-8").splitlines()
sentences = [["<s>", *line.split(), "</s>"] for line in lines]

one, two, three = Counter(), defaultdict(Counter), defaultdict(Counter)
for s in sentences:
    for a, b in zip(s, s[1:]):
        one[b] += 1
        two[a][b] += 1
    for a, b, c in zip(s, s[1:], s[2:]):
        three[a, b][c] += 1
total = one.total()


def chance(before, word):
    p1 = one[word] / total
    seen = two[before[-1]]
    p2 = seen[word] / seen.total() if seen else p1
    seen = three[tuple(before[-2:])]
    p3 = seen[word] / seen.total() if seen else p2
    return 0.1 * p1 + 0.5 * p2 + 0.4 * p3


def think(start, answer):
    before = ["<s>", *start.split()]
    for word in answer.split():
        best = sorted((w for w in one if w != "</s>"), key=lambda w: -chance(before, w))[:4]
        others = ", ".join(f"{w} {chance(before, w):.0%}" for w in best if w != word)
        print(f"{word:12}{chance(before, word):4.0%}   also: {others}")
        before.append(word)


if __name__ == "__main__":
    print(f"{sum(len(s) - 2 for s in sentences)} words, {len(one) - 1} different\n")
    think("I", "build web apps and I like the interface")
    print()
    think("I also trained", "a model that forecasts delhi's air quality")
