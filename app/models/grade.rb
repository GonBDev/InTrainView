class Grade < ApplicationRecord
  belongs_to :chat

  CRITERIA = {
    "interview" => %w[industry_knowledge clarity tone adaptability evidence_examples],
    "negotiation" => %w[request_clarity assertiveness justification handling_objections win_win_orientation]
  }.freeze

  LEGACY_CRITERIA = {
    "Industry knowledge" => "industry_knowledge", "Clarity" => "clarity", "Tone" => "tone",
    "Adaptability" => "adaptability", "Evidence and examples" => "evidence_examples",
    "Clarity of request" => "request_clarity", "Assertiveness" => "assertiveness",
    "Justification" => "justification", "Handling objections" => "handling_objections",
    "Win-win orientation" => "win_win_orientation"
  }.freeze

  validates :criterion, presence: true
  validates :score,
            numericality: { only_integer: true, in: 0..10 },
            allow_nil: true
  validates :advice, presence: true

  def criterion_id
    LEGACY_CRITERIA.fetch(criterion, criterion)
  end

  def self.label(criterion, locale: I18n.locale)
    I18n.t("grades.criteria.#{LEGACY_CRITERIA.fetch(criterion, criterion)}", locale: locale)
  end
end
