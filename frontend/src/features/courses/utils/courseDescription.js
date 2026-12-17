export function courseDescription(lang, course, source = course.description) {
  if (lang === 'ar') return course.description_ar || source
  return course.description_en || source
}
