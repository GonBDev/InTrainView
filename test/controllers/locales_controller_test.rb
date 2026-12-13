require "test_helper"

class LocalesControllerTest < ActionDispatch::IntegrationTest
  include Devise::Test::IntegrationHelpers

  test "language menu and final account menu follow the interface locale" do
    [false, true].each do |signed_in|
      sign_in User.create!(email: "navbar@example.com", password: "password123") if signed_in
      Language::SUPPORTED.each do |locale|
        path = root_path(from: "navbar")
        patch locale_path, params: { locale: locale, return_to: path }
        assert_redirected_to path
        follow_redirect!
        assert_select "#navbarSupportedContent > ul.navbar-nav", count: 2 do |groups|
          left, right = groups.map { |group| group.css("li > a, li > button").map { |el| el["id"] || el["href"] } }
          assert_equal signed_in ? [root_path, trainings_path] : [root_path], left
          expected = if signed_in
                       %w[quickStartMenu languageMenu navbarDropdown]
                     else
                       ["quickStartMenu", new_user_session_path, new_user_registration_path, "languageMenu"]
                     end
          assert_equal expected, right
        end
        assert_select "#navbarSupportedContent > .navbar-nav.ms-md-auto" do
          assert_select "button#languageMenu[aria-expanded=false]", text: locale.upcase, count: 1 do |buttons|
            label = I18n.t("nav.language", locale: locale)
            assert_equal "#{label} (#{Language::NATIVE_NAMES.fetch(locale)})", buttons.first["aria-label"]
            assert_select "i.fa-solid.fa-language[aria-hidden=true]"
          end
          assert_select "[aria-labelledby=languageMenu]" do
            assert_select "form[action='#{locale_path}'] input[name=return_to][value='#{path}']", count: 4
            assert_select "button.active", text: Language::NATIVE_NAMES.fetch(locale)
            Language.options.each { |name, _| assert_select "button", text: name }
          end
          assert_select "#navbarDropdown", count: signed_in ? 1 : 0
          next unless signed_in

          assert_select "li:nth-last-child(2) > #languageMenu"
          assert_select "li:last-child > #navbarDropdown"
          { profile: "user", account: "gear", logout: "right-from-bracket" }.each do |key, icon|
            assert_select "[aria-labelledby=navbarDropdown] a", text: I18n.t("nav.#{key}", locale: locale) do
              assert_select "i.fa-solid.fa-#{icon}.fa-fw[aria-hidden=true]"
            end
          end
          assert_select "a[href='#{destroy_user_session_path}'][data-turbo-method=delete]"
        end
      end
    end
  end

  test "signed in locale change updates only app locale and uses a safe return" do
    user = User.create!(email: "locale-controller@example.com", password: "password123", practice_locale: "fr")
    sign_in user
    patch locale_path, params: { locale: "ja", return_to: "//evil.example" }
    assert_redirected_to root_path
    assert_equal "ja", user.reload.app_locale
    assert_equal "fr", user.practice_locale
  end

  test "unsupported locale is rejected" do
    patch locale_path, params: { locale: "xx" }
    assert_response :unprocessable_entity
  end

  test "locale is scoped and does not leak to the next request" do
    patch locale_path, params: { locale: "es", return_to: root_path }
    get root_path
    assert_select "html[lang='es']"
    reset!
    get root_path
    assert_select "html[lang='en']"
  end

  test "homepage and authentication render representative labels in every locale" do
    expected = { en: "Practice the interview", es: "Practica la entrevista", fr: "Entraînez-vous", ja: "本番の前に" }

    expected.each do |locale, heading|
      patch locale_path, params: { locale: locale, return_to: root_path }
      get root_path
      assert_select "html[lang='#{locale}']"
      assert_select "h1", text: /#{Regexp.escape(heading)}/
      get new_user_session_path
      assert_response :success
      assert_select "form input[type='email']"
    end
  end

  test "authentication validation errors use the interface locale" do
    patch locale_path, params: { locale: "es", return_to: new_user_registration_path }
    post user_registration_path, params: { user: { email: "", password: "short", password_confirmation: "different" } }
    assert_response :unprocessable_entity
    assert_includes response.body, "no puede estar vacío"
    assert_includes response.body, "no coincide"
  end
end
