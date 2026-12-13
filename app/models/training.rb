class Training < ApplicationRecord
  belongs_to :user

  has_many :chats, dependent: :destroy

  CHALLENGE_TYPES = %w[interview negotiation].freeze
  validates :challenge_type, inclusion: { in: CHALLENGE_TYPES }
  validates :target_job, presence: true
  validates :practice_locale, inclusion: { in: Language::SUPPORTED }
end
