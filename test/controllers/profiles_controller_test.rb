require "test_helper"

class ProfilesControllerTest < ActionDispatch::IntegrationTest
  include Devise::Test::IntegrationHelpers

  test "profile translates predefined labels while preserving stored values" do
    user = User.create!(email: "profile-locale@example.com", password: "password123",
                        app_locale: "ja", country: "Japan", industry: "Technology",
                        experience: "1 to 3 years", skills: "Leadership")
    sign_in user
    get profile_path

    assert_response :success
    assert_select "h1", text: "プロフィール"
    assert_select "option[selected][value='Japan']", text: "日本"
    assert_select "option[selected][value='Technology']", text: "テクノロジー"
    assert_select "input[checked][value='1 to 3 years'] + span", text: "1〜3年"
    assert_equal "Japan", user.reload.country
    assert_equal "Technology", user.industry
  end
end
