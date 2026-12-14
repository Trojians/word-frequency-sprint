# word-frequency-sprint

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Trojians/word-frequency-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/Trojians/word-frequency-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Fastest Node.js 22 top-10 word frequency counter: the input is scanned once as bytes and no string is allocated per occurrence. Words of up to three letters are packed base-32 into a direct count array; words of four to ten letters are packed the same way (five bits per letter, exact in a Float64) into an open-addressing hash table over typed arrays, keyed by the full packed word rather than by any hash of it; words of eleven to sixteen letters are counted in a Map by their string; longer words go into a second table keyed by length, the packed first ten letters and a hash of the tail, with every hit verified byte for byte against the first occurrence, so collisions never merge distinct words. The best ten are kept as the counters are scanned — count descending, then word ascending — and only words that can reach the top ten are decoded back to strings. Standard library only. Reads the text from `<input>/<id>.in`, writes the ten most frequent words, one `<word> <count>` per line, to `<output>/<id>.out`.

## Run it

```sh
node main.ts
```

The grader mounts one test case at `/input/<id>.in`; the program writes the answer to `/output/<id>.out`. It reads no standard input and never touches `/output` itself.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zt1sj6ze&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
