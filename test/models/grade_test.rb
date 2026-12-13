require "test_helper"

class GradeTest < ActiveSupport::TestCase
  test "legacy English criterion maps to stable identifier" do
    assert_equal "industry_knowledge", Grade.new(criterion: "Industry knowledge").criterion_id
    assert_equal "Conocimiento del sector", Grade.label("Industry knowledge", locale: :es)
  end
end
