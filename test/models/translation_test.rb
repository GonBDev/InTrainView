require "test_helper"

class TranslationTest < ActiveSupport::TestCase
  setup { I18n.eager_load! }

  test "application translation keys and interpolation placeholders match English" do
    keys = flatten(I18n.backend.send(:translations).fetch(:en))

    %i[es fr ja].each do |locale|
      translated = flatten(I18n.backend.send(:translations).fetch(locale))
      scopes = %w[flash nav common trainings profile chats grades home auth transcriptions mailers]
      app_keys = keys.keys.grep(/\A(?:#{scopes.join('|')})\./)
      app_keys -= keys.keys.grep(/\Aflash\.actions\./)
      assert_empty app_keys - translated.keys, "missing #{locale} keys"
      app_keys.each do |key|
        assert_equal placeholders(keys[key]), placeholders(translated[key]), "placeholder mismatch for #{locale}.#{key}"
      end
    end
  end

  test "localized surfaces do not contain known hard-coded English interface text" do
    files = Dir[Rails.root.join("app/views/**/*.erb")] + Dir[Rails.root.join("app/javascript/**/*.js")]
    forbidden = [
      "Practice the interview before the real one.", "My trainings", "Practice history",
      "Practice complete", "Your profile", "Welcome back", "Create your account",
      "Waiting for the assistant…", "You have unsaved changes"
    ]

    offenders = files.filter_map do |file|
      matches = forbidden.select { |text| File.read(file).include?(text) }
      "#{file.delete_prefix("#{Rails.root}/")}: #{matches.join(', ')}" if matches.any?
    end
    assert_empty offenders, offenders.join("\n")
  end

  private

  def flatten(hash, prefix = nil)
    hash.each_with_object({}) do |(key, value), result|
      full = [prefix, key].compact.join(".")
      value.is_a?(Hash) ? result.merge!(flatten(value, full)) : result[full] = value.to_s
    end
  end

  def placeholders(value)
    value.scan(/%\{([^}]+)\}/).flatten.sort
  end
end
