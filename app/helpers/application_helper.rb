module ApplicationHelper
  def translated_options(values, scope)
    values.map do |value|
      key = value.parameterize(separator: "_")
      [t("#{scope}.#{key}", default: value), value]
    end
  end
end
