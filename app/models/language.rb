module Language
  SUPPORTED = %w[en es fr ja].freeze
  NATIVE_NAMES = {
    "en" => "English",
    "es" => "Español",
    "fr" => "Français",
    "ja" => "日本語"
  }.freeze
  SPEECH_TAGS = {
    "en" => "en-US",
    "es" => "es-ES",
    "fr" => "fr-FR",
    "ja" => "ja-JP"
  }.freeze

  def self.options
    SUPPORTED.map { |locale| [NATIVE_NAMES.fetch(locale), locale] }
  end
end
