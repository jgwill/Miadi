# Context layer — Live Movement Interpretation

## Shared terms

| term | meaning here |
|---|---|
| provider | one way of learning and answering: kNN, DTW, Wekinator, a TensorFlow.js model, a Python service. `Provider` in `@miadi/movement-interpretation` |
| reading | what a provider says about the movement: a label, named outputs, a confidence |
| interpretation | a reading joined to the movement it answered (`LiveInterpreter` in `movement-conductor`) |
| mapping | the rules from readings to musical actions, as data, owned by an agent or the person |
| tier | how fast an answer must come back: reflex (ms), phrase (s), composition (≤ 1 min) |
| held value | a frame that repeats its predecessor: the transport, not the body |

## What is already known (carried, verified 2026-08-16 in the sibling packet)

- Wekinator's three task families: regression (neural network, linear, polynomial), classification
  (kNN, SVM, decision tree, AdaBoost, naive Bayes), dynamic time warping for whole gestures.
- Interactive machine learning is defined by the demonstrate, train, evaluate, correct loop, which is
  why small fast-training models dominate it.
- Mapping, not the synthesiser, decides an instrument's feel (Hunt, Wanderley, Paradis 2002).
- Field captures ran at 5 to 10 Hz delivered; gesture work usually wants 100 Hz or more.
  The package's own measure on 2026-08-16: 23.8 Hz of new values, 41 ms median gap.
- Wekinator is a Java desktop application, maintained lightly, unchanged in architecture since 2.0.

## Checked live this session (2026-11-29)

- RapidLib, written with Rebecca Fiebrink at Goldsmiths for RAPID-MIX, is on npm (`rapidlib` 1.2.0):
  kNN classification, MLP regression, DTW series classification. Last updated 2018.
- TensorFlow.js runs in node on a pure-JavaScript CPU backend or a WASM backend, with no native
  library. The native `tfjs-node` is at least an order of magnitude faster where it installs.
- ONNX Runtime ships Android as a Java/C++ AAR and Python wheels for listed platforms. No source
  found confirms a Python or node build for Termux. To test on a device.

## Measured this session

`node scripts/bench.mjs` in `packages/movement-interpretation`, x86_64 container, node 22:
kNN classify over 200 examples of 9 channels 46 µs; kNN regression 38 µs; DTW over a 48-frame
window against 12 templates 263 µs; features of a 60 s window 61 µs. The phone's figures are
measured by running the same script in Termux.

## Field lanes (briefs, not yet run)

| code | field | objective | output |
|---|---|---|---|
| LMI1 | on-device learning runtimes | which runtimes train or run a small gesture model in node or Python on Android/Termux (TensorFlow.js, ONNX Runtime, RapidLib, scikit-learn, River for online learning, TFLite), with install evidence | `lanes/LMI1-on-device-learning-runtimes.md` |
| LMI2 | gesture recognition from inertial data with few examples | kNN, DTW and its variants, GMM/HMM (XMM), small MLPs and recurrent nets, windowed features; what works at 10 to 25 Hz | `lanes/LMI2-few-shot-inertial-gesture-recognition.md` |
| LMI3 | latency in interactive music systems and conducting | perceptual thresholds for action-to-sound, conducting-gesture systems, how systems split fast and slow paths | `lanes/LMI3-latency-tiers-and-conducting.md` |
| LMI4 | agents interpreting performance | language-model and symbolic agents reading a stream over windows and changing a mapping; co-creative musical agents; evaluation without ground truth | `lanes/LMI4-agentic-musical-interpretation.md` |
| LMI5 | consent and sovereignty of body data | consent for models trained on a person's movement, retention, OCAP and Indigenous data sovereignty applied to gesture corpora | `lanes/LMI5-consent-and-body-data.md` |
