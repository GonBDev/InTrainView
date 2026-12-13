import { Controller } from "@hotwired/stimulus"

// Trainings page: combine practice mode, language, and job-title search filters.
export default class extends Controller {
  static targets = ["item", "tab", "query", "language", "empty"]

  connect() {
    this.kind = "all"
    this.locale = "all"
    // With no training yet, the page has no filters to run
    if (this.hasQueryTarget) this.apply()
  }

  show(event) {
    this.kind = event.currentTarget.dataset.kind
    this.tabTargets.forEach((tab) => {
      const active = tab === event.currentTarget
      tab.classList.toggle("is-active", active)
      tab.setAttribute("aria-pressed", active)
    })
    this.apply()
  }

  search() {
    this.apply()
  }

  language(event) {
    this.locale = event.currentTarget.value
    this.apply()
  }

  apply() {
    const words = this.queryTarget.value.trim().toLowerCase()
    let visible = 0

    this.itemTargets.forEach((item) => {
      const kindMatches = this.kind === "all" || item.dataset.kind === this.kind
      const languageMatches = this.locale === "all" || item.dataset.locale === this.locale
      const match = kindMatches && languageMatches && item.dataset.title.includes(words)
      item.hidden = !match
      if (match) visible += 1
    })

    this.emptyTarget.hidden = visible > 0
  }
}
