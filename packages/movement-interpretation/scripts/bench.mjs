// Time each tier's provider on this machine, real clock. Run on the phone to know the phone.
//   node scripts/bench.mjs
import { KnnClassifier, KnnRegressor, DtwRecognizer, FrameWindow } from "../dist/index.js"
import { arch, cpus, platform } from "node:os"

const rnd = (n) => Array.from({ length: n }, () => Math.random() * 2 - 1)
const series = (len) => Array.from({ length: len }, () => rnd(9))
function time(label, n, fn) {
  for (let i = 0; i < 50; i += 1) fn()
  const t = process.hrtime.bigint()
  for (let i = 0; i < n; i += 1) fn()
  const us = Number(process.hrtime.bigint() - t) / 1000 / n
  console.log(`${label.padEnd(58)} ${us.toFixed(1).padStart(9)} µs`)
}
console.log(`node ${process.version} ${platform()} ${arch()} ${cpus()[0]?.model ?? ""}`)
const knn = new KnnClassifier({ k: 5 })
for (let i = 0; i < 200; i += 1) knn.add(rnd(9), `g${i % 6}`)
time("reflex  kNN classify, 200 examples x 9 channels", 2000, () => knn.classify(rnd(9)))
const reg = new KnnRegressor({ k: 5 })
for (let i = 0; i < 200; i += 1) reg.add(rnd(9), rnd(3))
time("reflex  kNN regress, 200 examples, 3 outputs", 2000, () => reg.predict(rnd(9)))
const dtw = new DtwRecognizer({ band: 10 })
for (let i = 0; i < 12; i += 1) dtw.add(`g${i % 6}`, series(48))
const w48 = series(48)
time("phrase  DTW, 2 s window at 24 Hz (48 frames), 12 templates", 200, () => dtw.recognize(w48))
const win = new FrameWindow(60000)
for (let i = 0; i < 1440; i += 1) win.push({ values: rnd(9), at: new Date(1e12 + i * 41) })
time("composition  features of a 60 s window (1440 frames)", 200, () => win.features())
