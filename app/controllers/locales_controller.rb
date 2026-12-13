class LocalesController < ApplicationController
  skip_before_action :authenticate_user!

  def update
    locale = params[:locale].to_s
    return head :unprocessable_entity unless Language::SUPPORTED.include?(locale)

    current_user&.update!(app_locale: locale)
    cookies.signed[:app_locale] = {
      value: locale,
      expires: 1.year.from_now,
      same_site: :lax
    }

    redirect_to safe_return_path, status: :see_other
  end

  private

  def safe_return_path
    candidate = params[:return_to].to_s
    candidate.start_with?("/") && !candidate.start_with?("//") ? candidate : root_path
  end
end
