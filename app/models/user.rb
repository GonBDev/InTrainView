class User < ApplicationRecord
  include UserProfile

  devise :database_authenticatable, :registerable,
         :recoverable, :rememberable, :validatable

  has_many :trainings, dependent: :destroy
  has_many :chats, through: :trainings

  validates :app_locale, :practice_locale, inclusion: { in: Language::SUPPORTED }
end
