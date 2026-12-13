class AddLanguagePreferences < ActiveRecord::Migration[8.1]
  def change
    add_column :users, :app_locale, :string, default: "en", null: false
    add_column :users, :practice_locale, :string, default: "en", null: false
    add_column :trainings, :practice_locale, :string, default: "en", null: false
    add_column :chats, :practice_locale, :string, default: "en", null: false

    add_check_constraint :users, "app_locale IN ('en', 'es', 'fr', 'ja')", name: "users_app_locale_supported"
    add_check_constraint :users, "practice_locale IN ('en', 'es', 'fr', 'ja')", name: "users_practice_locale_supported"
    add_check_constraint :trainings, "practice_locale IN ('en', 'es', 'fr', 'ja')",
                         name: "trainings_practice_locale_supported"
    add_check_constraint :chats, "practice_locale IN ('en', 'es', 'fr', 'ja')", name: "chats_practice_locale_supported"
  end
end
