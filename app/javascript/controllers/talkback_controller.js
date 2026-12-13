import { Controller } from "@hotwired/stimulus"

const MIN_RATE = 0.8
const MAX_RATE = 1.2
const DEFAULT_RATE = 1

export default class extends Controller {
  static values = { locale: String, translations: Object, paused: Boolean, preview: String }
  static targets = [
    "toggle", "status", "message", "endTurn", "voiceControls", "textMode",
    "settingsPanel", "settingsButton", "voiceSelect", "speed", "speedValue",
    "previewButton", "voiceHelp", "restartButton", "restartHelp"
  ]

  text(key) { return this.translationsValue[key] }

  initialize() {
    this.enabled = false
    this.autoSubmit = false
    this.settingsOpen = false
    this.voices = []
    this.preference = this.loadPreference()
  }

  connect() {
    if (this.hasToggleTarget) this.toggleTarget.checked = false
    if (!("speechSynthesis" in window)) {
      if (this.hasToggleTarget) this.toggleTarget.disabled = true
      if (this.hasStatusTarget) this.statusTarget.textContent = this.text("speech_unavailable")
      this.safeSyncSettings()
      return
    }

    this.refreshVoices = () => this.loadVoices()
    window.speechSynthesis.addEventListener?.("voiceschanged", this.refreshVoices)
    this.loadVoices()
  }

  change() {
    const requested = this.toggleTarget.checked
    this.enabled = requested
    this.stop()
    this.autoSubmit = false
    this.settingsOpen = false
    this.stopPreview()
    this.updateModeDisplay()

    this.endTurnTargets.forEach((button) => {
      button.hidden = !this.enabled
      button.disabled = true
    })

    if (!this.safeSyncSettings() && requested) return this.recoverVoiceMode()

    if (!this.enabled) {
      const voice = this.voiceController
      if (voice?.recorder?.state === "recording") voice.stop()
      else voice?.cancelPermission()
      return
    }

    try {
      const lastMessage = this.lastMessage
      if (lastMessage?.dataset.messageRole === "assistant") {
        this.speak(lastMessage)
      } else if (lastMessage?.dataset.messageRole === "user") {
        this.statusTarget.textContent = this.text("waiting_assistant")
      } else {
        this.statusTarget.textContent = this.text("waiting_opening")
      }
    } catch (_error) {
      this.recoverVoiceMode()
    }
  }

  get lastMessage() {
    const messages = this.element.querySelectorAll("#chat_messages [data-message-role]")
    return messages[messages.length - 1]
  }

  get canRestart() {
    const header = this.element.querySelector(".chat-top")
    const timer = header && this.application.getControllerForElementAndIdentifier(header, "timer")
    return this.enabled && !this.pausedValue && !this.toggleTarget.disabled &&
      timer?.secondsLeft() > 0 && !this.submitting &&
      this.lastMessage?.dataset.messageRole === "assistant" && !this.voiceController?.inputTarget.disabled
  }

  syncRestart() {
    if (!this.hasRestartButtonTarget) return
    this.restartButtonTarget.disabled = !this.canRestart
    this.restartHelpTarget.hidden = !this.submitting && this.lastMessage?.dataset.messageRole === "assistant"
  }

  restart(event) {
    const voice = this.voiceController
    if (!voice || !this.canRestart) return
    if (voice.hasUnsentWork && !window.confirm(event.currentTarget.dataset.confirmRestart)) return
    if (!this.canRestart) return this.syncRestart()

    this.autoSubmit = false
    voice.discardAnswer()
    this.change()
    this.settingsButtonTarget.focus()
  }

  messageTargetConnected(message) {
    this.syncRestart()
    if (this.enabled) this.speak(message)
  }

  speak(message) {
    this.stop()
    const text = Array.from(message.querySelectorAll(".chat-bubble p"))
      .map((paragraph) => paragraph.textContent).join("\n")
    if (!text.trim()) return

    const utterance = this.buildUtterance(text)
    this.utterance = utterance
    utterance.onend = () => {
      if (this.utterance !== utterance) return
      this.utterance = null
      if (this.enabled) this.startListening()
    }
    utterance.onerror = () => {
      if (this.utterance !== utterance) return
      this.utterance = null
      if (this.hasStatusTarget) this.statusTarget.textContent = this.text("speech_failed")
      this.syncPreviewAvailability()
    }
    this.statusTarget.textContent = this.text("speaking")
    window.speechSynthesis.speak(utterance)
    this.safeSyncSettings()
  }

  buildUtterance(text) {
    const utterance = new SpeechSynthesisUtterance(text)
    const voice = this.selectedVoice()
    utterance.lang = voice?.lang || this.localeValue
    utterance.rate = this.preference.rate
    utterance.pitch = 1
    if (voice) utterance.voice = voice
    return utterance
  }

  loadVoices() {
    try {
      this.voices = window.speechSynthesis.getVoices() || []
    } catch (_error) {
      this.voices = []
    }
    // A partial list may gain the preferred voice on a later voiceschanged event.
    this.safeSyncSettings()
  }

  matchingVoices() {
    const base = this.localeValue.toLowerCase().split("-")[0]
    return this.voices.filter((voice) => voice.lang.toLowerCase().split("-")[0] === base)
  }

  automaticVoice() {
    const requested = this.localeValue.toLowerCase()
    const matches = this.matchingVoices()
    return matches.find((voice) => voice.lang.toLowerCase() === requested) ||
      matches.find((voice) => voice.default) || matches[0] || null
  }

  selectedVoice() {
    if (this.preference.voice) {
      const explicit = this.matchingVoices().find((voice) => this.voiceId(voice) === this.preference.voice)
      if (explicit) return explicit
    }
    return this.automaticVoice()
  }

  voiceId(voice) {
    return voice.voiceURI || `${voice.name}|${voice.lang}`
  }

  syncSettings() {
    this.syncRestart()
    const matches = this.matchingVoices()
    const automatic = this.automaticVoice()
    this.voiceSelectTargets.forEach((select) => {
      const previous = this.preference.voice || ""
      select.replaceChildren()
      select.add(new Option(this.automaticLabel(automatic), ""))
      matches.forEach((voice) => select.add(new Option(`${voice.name} — ${voice.lang}`, this.voiceId(voice))))
      select.value = matches.some((voice) => this.voiceId(voice) === previous) ? previous : ""
      select.disabled = !("speechSynthesis" in window)
    })
    this.speedTargets.forEach((input) => { input.value = this.preference.rate })
    this.speedValueTargets.forEach((output) => { output.textContent = `${this.preference.rate.toFixed(1)}×` })
    this.voiceHelpTargets.forEach((help) => {
      help.textContent = matches.length ? this.text("matching_voices") : this.text("no_matching_voice")
    })
    this.syncPreviewAvailability()
    this.settingsPanelTargets.forEach((panel) => { panel.hidden = !this.settingsOpen })
    this.settingsButtonTargets.forEach((button) => button.setAttribute("aria-expanded", String(this.settingsOpen)))
  }

  safeSyncSettings() {
    try {
      this.syncSettings()
      return true
    } catch (_error) {
      if (this.hasStatusTarget) this.statusTarget.textContent = this.text("settings_failed")
      return false
    }
  }

  recoverVoiceMode() {
    this.enabled = false
    this.autoSubmit = false
    this.settingsOpen = false
    if (this.hasToggleTarget) this.toggleTarget.checked = false
    this.updateModeDisplay()
    this.endTurnTargets.forEach((button) => { button.hidden = true; button.disabled = true })
    if (this.hasStatusTarget) this.statusTarget.textContent = this.text("settings_failed")
  }

  automaticLabel(voice) {
    return voice ? `${this.text("automatic")} — ${voice.name} (${voice.lang})` : this.text("automatic")
  }

  selectVoice(event) {
    this.preference.voice = event.currentTarget.value || null
    this.savePreference()
    this.safeSyncSettings()
  }

  changeSpeed(event) {
    this.preference.rate = this.validRate(event.currentTarget.value)
    this.savePreference()
    this.safeSyncSettings()
  }

  resetSettings() {
    this.preference = { voice: null, rate: DEFAULT_RATE }
    this.savePreference()
    this.stopPreview()
    this.safeSyncSettings()
  }

  toggleSettings() {
    this.settingsOpen = !this.settingsOpen
    if (!this.settingsOpen) this.stopPreview()
    this.safeSyncSettings()
  }

  closeSettings() {
    this.settingsOpen = false
    this.stopPreview()
    this.safeSyncSettings()
  }

  preview() {
    if (!this.previewAllowed()) return
    this.stopPreview()
    const preview = this.buildUtterance(this.previewValue)
    this.previewUtterance = preview
    preview.onend = () => {
      if (this.previewUtterance === preview) this.previewUtterance = null
      this.syncPreviewAvailability()
    }
    preview.onerror = () => {
      this.previewUtterance = null
      if (this.hasStatusTarget) this.statusTarget.textContent = this.text("preview_failed")
      this.syncPreviewAvailability()
    }
    this.syncPreviewAvailability()
    window.speechSynthesis.speak(preview)
  }

  stopPreview() {
    if (!this.previewUtterance) return
    this.previewUtterance.onend = null
    this.previewUtterance.onerror = null
    this.previewUtterance = null
    if ("speechSynthesis" in window) window.speechSynthesis.cancel()
  }

  previewAllowed() {
    const voice = this.voiceController
    return !!window.speechSynthesis?.speak && this.pausedValue && !this.utterance && !this.previewUtterance &&
      voice?.recorder?.state !== "recording" && !voice?.transcribing
  }

  syncPreviewAvailability() {
    this.previewButtonTargets.forEach((button) => { button.disabled = !this.previewAllowed() })
  }

  storageKey() { return `intrainview.voice.${this.localeValue.toLowerCase().split("-")[0]}` }

  loadPreference() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(this.storageKey()) || "null")
      return { voice: typeof saved?.voice === "string" ? saved.voice : null, rate: this.validRate(saved?.rate) }
    } catch (_error) {
      return { voice: null, rate: DEFAULT_RATE }
    }
  }

  savePreference() {
    try { window.localStorage.setItem(this.storageKey(), JSON.stringify(this.preference)) } catch (_error) { /* unavailable */ }
  }

  validRate(value) {
    const rate = Number(value)
    return Number.isFinite(rate) && rate >= MIN_RATE && rate <= MAX_RATE ? Math.round(rate * 10) / 10 : DEFAULT_RATE
  }

  stop(event) {
    // Finish can still be declined until Turbo accepts the submission.
    if (event?.type === "submit" && event.target.closest(".chat-top")) return
    this.listeningRequest = null
    if (event?.type === "submit" && event.target.matches(".chat-composer") && !event.defaultPrevented) {
      this.submitting = true
      this.syncRestart()
      return
    }
    if (event?.type === "turbo:submit-start") {
      this.enabled = this.autoSubmit = false
      this.toggleTarget.checked = false
      this.voiceController?.cancelCapture()
      this.updateModeDisplay()
      this.syncRestart()
    }
    if (this.utterance) {
      this.utterance.onend = null
      this.utterance.onerror = null
      this.utterance = null
    }
    this.stopPreview()
    if ("speechSynthesis" in window) window.speechSynthesis.cancel()
    if (this.hasStatusTarget) this.statusTarget.textContent = ""
    this.syncPreviewAvailability()
  }

  disconnect() {
    this.enabled = false
    if (this.refreshVoices && "speechSynthesis" in window) {
      window.speechSynthesis.removeEventListener?.("voiceschanged", this.refreshVoices)
    }
    this.stop({ type: "turbo:before-cache" })
  }

  get voiceController() {
    const composer = this.element.querySelector("#chat_composer")
    return composer ? this.application.getControllerForElementAndIdentifier(composer, "voice") : null
  }

  endTurnTargetConnected(button) { button.hidden = !this.enabled; button.disabled = true }
  voiceControlsTargetConnected(element) {
    this.submitting = false
    element.hidden = !this.enabled
    this.safeSyncSettings()
  }
  submissionEnded() {
    this.submitting = false
    this.syncRestart()
  }
  settingsPanelTargetConnected() { this.safeSyncSettings() }
  settingsButtonTargetConnected() { this.safeSyncSettings() }
  textModeTargetConnected(element) { element.hidden = Boolean(this.enabled) }

  async startListening() {
    if (!this.enabled) return
    const voice = this.voiceController
    if (!voice || voice.inputTarget.disabled) return
    this.statusTarget.textContent = this.text("requesting_microphone")
    const request = this.listeningRequest = Symbol()
    await voice.start()
    if (request !== this.listeningRequest || voice !== this.voiceController) return
    if (!this.enabled || !this.element.isConnected) {
      if (voice.recorder?.state === "recording") voice.stop()
      return
    }
    if (voice.recorder?.state === "recording") {
      this.endTurnTargets.forEach((button) => { button.disabled = false })
      this.statusTarget.textContent = this.text("listening_end")
    } else {
      this.statusTarget.textContent = this.text("microphone_unavailable")
    }
    this.syncPreviewAvailability()
  }

  endTurn() {
    this.endTurnTargets.forEach((button) => { button.disabled = true })
    const voice = this.voiceController
    if (voice?.recorder?.state === "recording") {
      this.autoSubmit = true
      voice.stop()
      this.statusTarget.textContent = this.text("transcribing")
    }
    this.syncPreviewAvailability()
  }

  updateModeDisplay() {
    this.voiceControlsTargets.forEach((element) => { element.hidden = !this.enabled })
    this.textModeTargets.forEach((element) => { element.hidden = this.enabled })
  }

  changeMode() {
    this.autoSubmit = false
    this.stopPreview()
    this.toggleTarget.checked = false
    this.change()
  }

  submitTurn() {
    if (!this.enabled || !this.autoSubmit) return
    this.autoSubmit = false
    const voice = this.voiceController
    if (!voice || voice.inputTarget.disabled) return this.changeMode()
    const form = voice.inputTarget.form
    if (!form.checkValidity()) { this.changeMode(); return form.reportValidity() }
    this.statusTarget.textContent = this.text("waiting_assistant")
    form.requestSubmit()
  }

  transcriptionFailed(event) {
    this.changeMode()
    this.statusTarget.textContent = event.detail.message
  }
}
