require "test_helper"

class ChatsControllerTest < ActionDispatch::IntegrationTest
  include Devise::Test::IntegrationHelpers

  test "active restart and paused preview are mutually exclusive in every interface language" do
    user = User.create!(email: "restart@example.com", password: "password123")
    training = user.trainings.create!(challenge_type: "interview", target_job: "Developer")
    chat = training.chats.create!(status: "in_progress", practice_locale: "ja")
    chat.messages.create!(role: "assistant", content: "こんにちは")
    sign_in user
    Language::SUPPORTED.each do |locale|
      user.update!(app_locale: locale)
      chat.resume_timer!
      get chat_path(chat)
      assert_select "[data-action='talkback#restart']", text: I18n.t("chats.restart.label", locale: locale)
      assert_select "[data-action='talkback#preview']", count: 0
      chat.pause_timer!
      get chat_path(chat)
      assert_select "[data-action='talkback#restart']", count: 0
      assert_select "#voice_settings_paused [data-action='talkback#preview']"
    end
  end

  test "create snapshots training locale before generating opening question" do
    user = User.create!(email: "controller-chat@example.com", password: "password123")
    training = user.trainings.create!(challenge_type: "interview", target_job: "Developer", practice_locale: "fr")
    sign_in user

    fake = Object.new
    fake.define_singleton_method(:with_instructions) { |prompt| @prompt = prompt }
    fake.define_singleton_method(:ask) { |_| Struct.new(:content).new("Bonjour") }

    original_chat = RubyLLM.method(:chat)
    RubyLLM.define_singleton_method(:chat) { |**| fake }
    begin
      post training_chats_path(training)
    ensure
      RubyLLM.define_singleton_method(:chat, original_chat)
    end

    chat = training.chats.order(:id).last
    assert_redirected_to chat_path(chat)
    assert_equal "fr", chat.practice_locale
    assert_includes fake.instance_variable_get(:@prompt), "Français (fr)"
  end

  test "completed feedback localizes labels but preserves saved advice" do
    user = User.create!(email: "feedback-locale@example.com", password: "password123", app_locale: "es")
    training = user.trainings.create!(challenge_type: "interview", target_job: "Developer", practice_locale: "en")
    chat = training.chats.create!(status: "completed", practice_locale: "en", timer_started_at: nil)
    chat.messages.create!(role: "assistant", content: "Tell me about yourself.")
    chat.grades.create!(criterion: "Clarity", score: 8, advice: "Keep this historical English advice.")
    sign_in user

    get chat_path(chat)
    assert_response :success
    assert_select "h2", text: "Práctica completada"
    assert_select "h3", text: "Claridad"
    assert_includes response.body, "Keep this historical English advice."
    assert_includes response.body, "Idioma de práctica: English"
  end

  test "paused practice renders localized voice settings with practice-language preview" do
    user = User.create!(email: "voice-settings@example.com", password: "password123", app_locale: "es")
    training = user.trainings.create!(challenge_type: "interview", target_job: "Developer", practice_locale: "ja")
    chat = training.chats.create!(status: "in_progress", practice_locale: "ja", timer_started_at: nil,
                                  remaining_seconds: 600)
    chat.update_columns(timer_started_at: nil, remaining_seconds: 600)
    sign_in user

    get chat_path(chat)

    assert_response :success
    assert_select "button[aria-controls='voice_settings_paused'][aria-expanded='false']", text: "Ajustes de voz"
    assert_select "#voice_settings_paused[hidden] select[data-talkback-target='voiceSelect']"
    assert_select "#voice_settings_paused input[type='range'][min='0.8'][max='1.2'][step='0.1']"
    assert_select "[data-talkback-locale-value='ja-JP']"
    assert_select "input[data-talkback-target='toggle'][data-action='change->talkback#change']"
    assert_select "[data-talkback-target='voiceControls'][hidden]"
    assert_select "form[data-talkback-target='textMode']"
    assert_includes response.body, I18n.t("chats.voice_settings.preview_text", locale: :ja)
  end
end
