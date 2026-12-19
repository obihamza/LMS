const labels = {
  'user.created': ['إنشاء حساب', 'Account created'], 'user.updated': ['تعديل حساب', 'Account updated'], 'user.status': ['تغيير حالة حساب', 'Account status changed'], 'user.deleted': ['حذف حساب', 'Account deleted'], 'user.restored': ['إعادة حساب محذوف', 'Account restored'], 'user.imported': ['استيراد مستخدمين', 'Users imported'],
  'faculty.created': ['إضافة كلية', 'Faculty added'], 'faculty.updated': ['تعديل كلية', 'Faculty updated'], 'faculty.deleted': ['حذف كلية', 'Faculty deleted'],
  'department.created': ['إضافة قسم', 'Department added'], 'department.updated': ['تعديل قسم', 'Department updated'], 'department.deleted': ['حذف قسم', 'Department deleted'],
  'term.created': ['إضافة فصل', 'Term added'], 'term.updated': ['تعديل فصل', 'Term updated'], 'course.created': ['إضافة مساق', 'Course added'], 'course.updated': ['تعديل مساق', 'Course updated'], 'course.decided': ['قرار في مساق مقترح', 'Course proposal decided'], 'course.proposed': ['اقتراح مساق', 'Course proposed'],
  'section.created': ['فتح شعبة', 'Section opened'], 'section.updated': ['تعديل شعبة', 'Section updated'], 'enrollment.created': ['تسجيل طالب', 'Student enrolled'], 'enrollment.withdrawn': ['سحب طالب', 'Student withdrawn'],
  'payment.refunded': ['رد رسوم مساق', 'Course fee refunded'], 'grade.changed': ['تعديل علامة منشورة', 'Published grade changed'], 'grades.finalized': ['اعتماد علامات نهائية', 'Grades finalised'], 'review.moderated': ['مراجعة تقييم', 'Review moderated'], 'announcement.created': ['نشر إعلان', 'Announcement published'], 'announcement.deleted': ['حذف إعلان', 'Announcement deleted'], 'report.exported': ['تصدير تقرير', 'Report exported'],
}
export const auditAction = (t, action) => (labels[action] ? t(...labels[action]) : action)
