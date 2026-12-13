# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_12_000000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "active_storage_attachments", force: :cascade do |t|
    t.string "name", null: false
    t.string "record_type", null: false
    t.bigint "record_id", null: false
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", force: :cascade do |t|
    t.string "key", null: false
    t.string "filename", null: false
    t.string "content_type"
    t.text "metadata"
    t.string "service_name", null: false
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.datetime "created_at", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "chats", force: :cascade do |t|
    t.bigint "training_id", null: false
    t.text "summary"
    t.text "description"
    t.string "status"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "remaining_seconds", default: 900, null: false
    t.datetime "timer_started_at"
    t.string "practice_locale", default: "en", null: false
    t.index ["training_id"], name: "index_chats_on_training_id"
    t.check_constraint "practice_locale::text = ANY (ARRAY['en'::character varying, 'es'::character varying, 'fr'::character varying, 'ja'::character varying]::text[])", name: "chats_practice_locale_supported"
  end

  create_table "grades", force: :cascade do |t|
    t.bigint "chat_id", null: false
    t.string "criterion"
    t.integer "score"
    t.text "advice"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["chat_id"], name: "index_grades_on_chat_id"
  end

  create_table "messages", force: :cascade do |t|
    t.bigint "chat_id", null: false
    t.string "role"
    t.text "content"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["chat_id"], name: "index_messages_on_chat_id"
  end

  create_table "trainings", force: :cascade do |t|
    t.string "challenge_type"
    t.string "target_job"
    t.string "job_description"
    t.string "status"
    t.string "summary"
    t.bigint "user_id", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "practice_locale", default: "en", null: false
    t.index ["user_id"], name: "index_trainings_on_user_id"
    t.check_constraint "practice_locale::text = ANY (ARRAY['en'::character varying, 'es'::character varying, 'fr'::character varying, 'ja'::character varying]::text[])", name: "trainings_practice_locale_supported"
  end

  create_table "users", force: :cascade do |t|
    t.string "email", default: "", null: false
    t.string "encrypted_password", default: "", null: false
    t.string "reset_password_token"
    t.datetime "reset_password_sent_at"
    t.datetime "remember_created_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "country"
    t.date "birthday"
    t.string "industry"
    t.string "job_title"
    t.string "experience"
    t.string "skills"
    t.text "bio"
    t.string "app_locale", default: "en", null: false
    t.string "practice_locale", default: "en", null: false
    t.index ["email"], name: "index_users_on_email", unique: true
    t.index ["reset_password_token"], name: "index_users_on_reset_password_token", unique: true
    t.check_constraint "app_locale::text = ANY (ARRAY['en'::character varying, 'es'::character varying, 'fr'::character varying, 'ja'::character varying]::text[])", name: "users_app_locale_supported"
    t.check_constraint "practice_locale::text = ANY (ARRAY['en'::character varying, 'es'::character varying, 'fr'::character varying, 'ja'::character varying]::text[])", name: "users_practice_locale_supported"
  end

  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "chats", "trainings"
  add_foreign_key "grades", "chats"
  add_foreign_key "messages", "chats"
  add_foreign_key "trainings", "users"
end
