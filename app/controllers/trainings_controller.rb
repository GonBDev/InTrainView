class TrainingsController < ApplicationController
  def new
    @training = current_user.trainings.build(
      challenge_type: params[:challenge_type],
      practice_locale: current_user.practice_locale
    )
  end

  def create
    @training = current_user.trainings.build(training_params)
    @training.status = "draft"

    if @training.save
      redirect_to training_path(@training), notice: t("flash.training_created"), status: :see_other
    else
      render :new, status: :unprocessable_entity
    end
  end

  def index
    @trainings = current_user.trainings.order(created_at: :desc)
  end

  def show
    @training = current_user.trainings.find(params[:id])
    @chats = @training.chats.order(created_at: :desc, id: :desc)
    @chats = @training.chats.includes(:messages, :grades)
                      .order(created_at: :desc, id: :desc)
  end

  def edit
    @training = current_user.trainings.find(params[:id])
  end

  def update
    @training = current_user.trainings.find(params[:id])

    if @training.update(training_params)
      redirect_to training_path(@training), notice: t("flash.training_updated"), status: :see_other
    else
      render :edit, status: :unprocessable_entity
    end
  end

  def destroy
    @training = current_user.trainings.find(params[:id])
    @training.destroy!

    redirect_to trainings_path, notice: t("flash.training_deleted"), status: :see_other
  end

  private

  def training_params
    params.require(:training).permit(:challenge_type, :target_job, :job_description, :practice_locale)
  end
end
