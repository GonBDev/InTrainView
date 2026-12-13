require "test_helper"

class TrainingTest < ActiveSupport::TestCase
  test "changing a user preference does not change an existing training" do
    user = User.create!(email: "training-locale@example.com", password: "password123", practice_locale: "fr")
    training = user.trainings.create!(challenge_type: "interview", target_job: "Developer", practice_locale: user.practice_locale)
    user.update!(practice_locale: "ja")
    assert_equal "fr", training.reload.practice_locale
  end
end
