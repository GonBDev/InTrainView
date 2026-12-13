require "test_helper"

class TrainingsControllerTest < ActionDispatch::IntegrationTest
  include Devise::Test::IntegrationHelpers

  test "new training receives the user default without coupling preferences" do
    user = User.create!(email: "controller-training@example.com", password: "password123", app_locale: "es", practice_locale: "ja")
    sign_in user
    get new_training_path
    assert_response :success
    assert_select "select[name='training[practice_locale]'] option[selected][value='ja']"
    assert_equal "es", user.reload.app_locale
  end

  test "training index and form render localized labels without changing practice preference" do
    user = User.create!(email: "localized-training@example.com", password: "password123",
                        app_locale: "fr", practice_locale: "ja")
    user.trainings.create!(challenge_type: "interview", target_job: "Développeur", practice_locale: "ja")
    sign_in user
    get trainings_path
    assert_select "h1", text: "Mes entraînements"
    assert_select "select[data-filter-target='language'] option[value='ja']", text: "日本語"
    assert_select "[data-filter-target='empty']", text: /mode, à la langue/
    get new_training_path
    assert_select "label", text: "Langue de l’exercice"
    assert_select "select[name='training[practice_locale]'] option[selected][value='ja']"
    assert_equal "ja", user.reload.practice_locale
  end


  test "cards and history badges use training and chat locale snapshots" do
    user = User.create!(email: "badges@example.com", password: "password123")
    training = user.trainings.create!(challenge_type: "interview", target_job: "Developer", practice_locale: "fr")
    chat = training.chats.create!(status: "in_progress", practice_locale: "ja")
    sign_in user

    get trainings_path
    assert_select "a[data-locale='fr'] .language-badge", text: "FR"
    assert_select "a[data-locale='fr'][data-kind='interview']"

    get training_path(training)
    assert_select ".h-row .language-badge", text: "JA"
    assert_equal "ja", chat.reload.practice_locale
  end
end
