import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"

async function loadController(path, name) {
  let source = await readFile(path, "utf8")
  source = source.replace('import { Controller } from "@hotwired/stimulus"', "class Controller {}")
  source = source.replace("export default class extends Controller", `class ${name} extends Controller`)
  source += `\nexport default ${name}\n`
  return (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)).default
}

const TalkbackController = await loadController(
  new URL("../../app/javascript/controllers/talkback_controller.js", import.meta.url),
  "TalkbackController"
)
const FilterController = await loadController(
  new URL("../../app/javascript/controllers/filter_controller.js", import.meta.url),
  "FilterController"
)

test("voice selection is limited to the chat practice language", () => {
  const controller = Object.create(TalkbackController.prototype)
  controller.localeValue = "es-ES"
  controller.voices = [
    { name: "English", lang: "en-US", voiceURI: "en" },
    { name: "Spanish Latin", lang: "es-MX", voiceURI: "es-mx", default: true },
    { name: "Spanish Spain", lang: "es-ES", voiceURI: "es-es" }
  ]
  controller.preference = { voice: "en", rate: 1 }

  assert.deepEqual(controller.matchingVoices().map((voice) => voice.voiceURI), ["es-mx", "es-es"])
  assert.equal(controller.automaticVoice().voiceURI, "es-es")
  assert.equal(controller.selectedVoice().voiceURI, "es-es")
})

test("voice preferences reject malformed storage and invalid speeds", () => {
  const controller = Object.create(TalkbackController.prototype)
  controller.localeValue = "ja-JP"
  const originalWindow = globalThis.window
  globalThis.window = { localStorage: { getItem: () => "not-json" } }

  assert.deepEqual(controller.loadPreference(), { voice: null, rate: 1 })
  globalThis.window = { localStorage: { getItem: () => { throw new Error("blocked") } } }
  assert.deepEqual(controller.loadPreference(), { voice: null, rate: 1 })
  assert.equal(controller.validRate(0.8), 0.8)
  assert.equal(controller.validRate(1.2), 1.2)
  assert.equal(controller.validRate(1.3), 1)
  globalThis.window = originalWindow
})

test("voice preview completion never starts recording or submits", () => {
  const controller = Object.create(TalkbackController.prototype)
  controller.pausedValue = true
  controller.utterance = null
  controller.previewUtterance = null
  controller.localeValue = "ja-JP"
  controller.previewValue = "音声のサンプルです。"
  controller.preference = { voice: null, rate: 1.1 }
  controller.voices = []
  controller.previewButtonTargets = []
  let microphoneStarts = 0
  let submissions = 0
  const voice = { recorder: null, transcribing: false, start: () => { microphoneStarts += 1 }, inputTarget: { form: { requestSubmit: () => { submissions += 1 } } } }
  controller.application = { getControllerForElementAndIdentifier: () => voice }
  controller.element = { querySelector: () => ({}) }
  const originalWindow = globalThis.window
  const originalUtterance = globalThis.SpeechSynthesisUtterance
  let spoken
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  globalThis.window = { speechSynthesis: { speak: (utterance) => { spoken = utterance }, cancel: () => {} } }

  assert.equal(controller.previewAllowed(), true)
  controller.preview()
  spoken.onend()
  assert.equal(microphoneStarts, 0)
  assert.equal(submissions, 0)
  assert.equal(controller.previewUtterance, null)

  globalThis.window = originalWindow
  globalThis.SpeechSynthesisUtterance = originalUtterance
})

test("voice preferences remain language-specific across controller replacement", () => {
  const saved = new Map()
  const originalWindow = globalThis.window
  globalThis.window = { localStorage: {
    getItem: (key) => saved.get(key) || null,
    setItem: (key, value) => saved.set(key, value)
  } }
  const first = Object.create(TalkbackController.prototype)
  first.localeValue = "fr-FR"
  first.preference = { voice: "French", rate: 0.9 }
  first.savePreference()

  const replacement = Object.create(TalkbackController.prototype)
  replacement.localeValue = "fr-FR"
  assert.deepEqual(replacement.loadPreference(), { voice: "French", rate: 0.9 })
  replacement.localeValue = "en-US"
  assert.deepEqual(replacement.loadPreference(), { voice: null, rate: 1 })
  globalThis.window = originalWindow
})

const Voice = await loadController(new URL("../../app/javascript/controllers/voice_controller.js", import.meta.url), "Voice")

test("toggle, restart and Turbo replacement share playback while change mode preserves drafts", async () => {
  const originalWindow = globalThis.window
  const originalUtterance = globalThis.SpeechSynthesisUtterance
  let spoken
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  globalThis.window = {
    localStorage: { getItem: () => null, setItem: () => {} },
    speechSynthesis: {
      getVoices: () => [],
      addEventListener: () => {},
      speak: (utterance) => { spoken = utterance },
      cancel: () => {}
    }
  }

  const controller = Object.create(TalkbackController.prototype)
  const voiceControls = { hidden: true }
  const textComposer = { hidden: false }
  const endTurn = { hidden: true, disabled: true }
  const status = { textContent: "" }
  const toggle = { checked: false, disabled: false }
  const assistant = {
    dataset: { messageRole: "assistant" },
    querySelectorAll: () => [{ textContent: "Tell me about yourself." }]
  }
  controller.localeValue = "en-US"
  controller.translationsValue = new Proxy({}, { get: (_target, key) => String(key) })
  controller.pausedValue = false
  controller.hasToggleTarget = true
  controller.toggleTarget = toggle
  controller.hasStatusTarget = true
  controller.statusTarget = status
  controller.voiceControlsTargets = [voiceControls]
  controller.textModeTargets = [textComposer]
  controller.endTurnTargets = [endTurn]
  controller.voiceSelectTargets = []
  controller.speedTargets = []
  controller.speedValueTargets = []
  controller.voiceHelpTargets = []
  controller.previewButtonTargets = []
  controller.settingsPanelTargets = []
  controller.settingsButtonTargets = []
  controller.element = {
    querySelector: () => null,
    querySelectorAll: () => [assistant]
  }

  controller.initialize()
  controller.voiceControlsTargetConnected(voiceControls)
  controller.textModeTargetConnected(textComposer)
  controller.connect()
  toggle.checked = true
  controller.change()

  assert.equal(voiceControls.hidden, false)
  assert.equal(textComposer.hidden, true)
  assert.equal(endTurn.hidden, false)
  assert.equal(spoken.text, "Tell me about yourself.")
  assert.equal(status.textContent, "speaking")

  const voice = Object.assign(new Voice(), {
    inputTarget: { value: "", dispatchEvent() {} }, playbackTarget: { pause() {}, removeAttribute() {} },
    statusTarget: {}, translationsValue: {}, recordTarget: { setAttribute() {} }
  })
  let starts = 0
  voice.start = () => { starts++ }
  const timer = { secondsLeft: () => 60 }
  controller.application = { getControllerForElementAndIdentifier: (_, id) => id === "timer" ? timer : voice }
  controller.element.querySelector = () => ({})
  controller.element.isConnected = true
  controller.settingsButtonTarget = { focus() {} }
  const action = { currentTarget: { dataset: { confirmRestart: "Discard?" } } }
  const oldEnd = spoken.onend
  controller.voices = [{ lang: "en-US", voiceURI: "one" }, { lang: "en-GB", voiceURI: "two" }]
  controller.preference = { voice: "two", rate: 1.2 }
  controller.restart(action)
  assert.equal(spoken.voice.voiceURI, "two")
  assert.equal(spoken.rate, 1.2)
  oldEnd()
  assert.equal(starts, 0)
  const previous = spoken
  voice.inputTarget.value = "draft"
  window.confirm = () => false
  controller.restart(action)
  assert.equal(voice.inputTarget.value, "draft")
  assert.equal(spoken, previous)
  window.confirm = () => true
  controller.restart(action)
  assert.equal(voice.inputTarget.value, "")
  assert.equal(spoken.text, "Tell me about yourself.")
  spoken.onend()
  spoken.onend()
  await Promise.resolve()
  assert.equal(starts, 1)
  const saved = controller.element.querySelectorAll
  controller.element.querySelectorAll = () => [assistant, { dataset: { messageRole: "user" } }]
  voice.inputTarget.value = "keep"
  controller.restart(action)
  assert.equal(voice.inputTarget.value, "keep")
  controller.changeMode()
  assert.equal(voice.inputTarget.value, "keep")
  assert.equal(textComposer.hidden, false)
  controller.element.querySelectorAll = saved
  toggle.checked = true
  controller.change()

  const replacementControls = { hidden: true }
  const replacementComposer = { hidden: false }
  controller.voiceControlsTargetConnected(replacementControls)
  controller.textModeTargetConnected(replacementComposer)
  assert.equal(replacementControls.hidden, false)
  assert.equal(replacementComposer.hidden, true)

  const nextAssistant = {
    dataset: { messageRole: "assistant" },
    querySelectorAll: () => [{ textContent: "Here is the next question." }]
  }
  controller.messageTargetConnected(nextAssistant)
  assert.equal(spoken.text, "Here is the next question.")

  globalThis.window = originalWindow
  globalThis.SpeechSynthesisUtterance = originalUtterance
})

test("settings initialization failure restores text mode and unchecks voice mode", () => {
  const originalWindow = globalThis.window
  globalThis.window = { speechSynthesis: { cancel: () => {} } }
  const controller = Object.create(TalkbackController.prototype)
  const toggle = { checked: true }
  const voiceControls = { hidden: true }
  const textComposer = { hidden: false }
  const status = { textContent: "" }
  controller.enabled = false
  controller.autoSubmit = false
  controller.settingsOpen = false
  controller.utterance = null
  controller.previewUtterance = null
  controller.toggleTarget = toggle
  controller.hasToggleTarget = true
  controller.hasStatusTarget = true
  controller.statusTarget = status
  controller.voiceControlsTargets = [voiceControls]
  controller.textModeTargets = [textComposer]
  controller.endTurnTargets = []
  controller.previewButtonTargets = []
  controller.translationsValue = { settings_failed: "Voice mode failed" }
  controller.syncSettings = () => { throw new Error("settings failed") }
  controller.element = { querySelector: () => null }

  controller.change()

  assert.equal(toggle.checked, false)
  assert.equal(voiceControls.hidden, true)
  assert.equal(textComposer.hidden, false)
  assert.equal(status.textContent, "Voice mode failed")
  globalThis.window = originalWindow
})

test("cancelled permission, recorder stop and transcription cannot affect a new turn", async (t) => {
  const mock = (key, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key])
  }
  let resolve, released = 0, uploads = 0, events = 0
  const pending = () => new Promise(done => { resolve = done })
  mock("navigator", { mediaDevices: { getUserMedia: pending } })
  mock("document", { querySelector: () => ({ content: "" }) })
  mock("fetch", () => { uploads++; return pending() })
  mock("MediaRecorder", class extends EventTarget {
    start() { this.state = "recording" }
    stop() { this.state = "inactive"; this.dispatchEvent(new Event("stop")) }
  })
  const stream = { getTracks: () => [{ stop() { released++ } }] }
  const voice = Object.assign(new Voice(), {
    translationsValue: {}, element: { isConnected: true }, inputTarget: { value: "new" },
    recordTarget: { setAttribute() {} }, stopTarget: {}, statusTarget: {}, dispatch() { events++ }
  })
  const first = voice.start()
  voice.cancelCapture()
  resolve(stream)
  await first
  assert.equal(released, 1)
  const second = voice.start()
  resolve(stream)
  await second
  voice.cancelCapture()
  assert.equal(uploads, 0)
  voice.capture = new AbortController()
  const signal = voice.capture.signal
  const upload = voice.transcribe(new Blob(["audio"]), signal)
  assert.equal(uploads, 1)
  voice.cancelCapture()
  assert.equal(signal.aborted, true)
  resolve({ ok: true, json: async () => ({ text: "stale" }) })
  await upload
  assert.equal(voice.inputTarget.value, "new")
  assert.equal(events, 0)
})

test("training filters combine mode, language, and search text", () => {
  const controller = Object.create(FilterController.prototype)
  controller.kind = "interview"
  controller.locale = "ja"
  controller.queryTarget = { value: "engineer" }
  controller.emptyTarget = { hidden: true }
  controller.itemTargets = [
    { dataset: { kind: "interview", locale: "ja", title: "software engineer" }, hidden: false },
    { dataset: { kind: "interview", locale: "en", title: "software engineer" }, hidden: false },
    { dataset: { kind: "negotiation", locale: "ja", title: "software engineer" }, hidden: false }
  ]

  controller.apply()

  assert.deepEqual(controller.itemTargets.map((item) => item.hidden), [false, true, true])
  assert.equal(controller.emptyTarget.hidden, true)
})
