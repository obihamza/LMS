// What each Computer Center permission is called, and which one opens each page.
// The API enforces the same rules. This file only decides what is offered on screen.
export const permissionNames = (t) => ({
  accounts: [t('حسابات الطلبة والمدرّسين', 'Student and instructor accounts'), t('إنشاء واستيراد وإيقاف، والموافقة على المدرّسين', 'Create, import, suspend, and approve instructors')],
  admins: [t('موظفو مركز الحاسوب', 'Computer Center staff'), t('إضافة موظفين وتحديد صلاحياتهم', 'Add staff and set what they may do')],
  courses: [t('المساقات والكليات والفصول', 'Courses, faculties and terms'), t('تعديل الدليل واعتماد المساقات المقترحة', 'Edit the catalogue and approve proposals')],
  enrollment: [t('الشعب والتسجيل', 'Sections and enrolment'), t('فتح الشعب وتسجيل الطلبة وسحبهم', 'Open sections, enrol and withdraw students')],
  reports: [t('التقارير', 'Reports'), t('عرض التقارير وتصديرها', 'View and export reports')],
  reviews: [t('التقييمات', 'Reviews'), t('قراءة ما كتبه الطلبة عن المساقات والمدرّسين', 'Read what students wrote about courses and instructors')],
  announcements: [t('الإعلانات العامة', 'University announcements'), t('نشر الإعلانات وحذفها', 'Publish and delete announcements')],
  payments: [t('المدفوعات', 'Payments'), t('متابعة رسوم المساقات المميزة وردّها', 'Follow premium course fees and refund them')],
  audit: [t('سجل العمليات', 'Audit log'), t('الاطلاع على من غيّر ماذا', 'See who changed what')],
})

const pageNeeds = {
  users: ['accounts', 'admins'],
  approvals: ['accounts', 'courses'],
  structure: ['courses'],
  courses: ['courses'],
  sections: ['enrollment'],
  students: ['enrollment'],
  reports: ['reports'],
  reviews: ['reviews'],
  payments: ['payments'],
  audit: ['audit'],
}

export const can = (user, ...any) => any.some((permission) => user?.permissions?.includes(permission))

/** path is the part after /app/, such as "sections/4". */
export const mayOpen = (user, path) => {
  if (path === 'department') return user.role === 'instructor' && can(user, 'department_head')
  const needs = user.role === 'admin' && pageNeeds[path.split('/')[0]]
  return !needs || can(user, ...needs)
}
