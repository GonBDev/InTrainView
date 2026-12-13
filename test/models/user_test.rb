require "test_helper"

class UserTest < ActiveSupport::TestCase
  test "locale defaults are English and supported values are validated" do
    user = User.new(email: "locale@example.com", password: "password123")
    assert_equal "en", user.app_locale
    assert_equal "en", user.practice_locale
    user.app_locale = "xx"
    assert_not user.valid?
  end
end
