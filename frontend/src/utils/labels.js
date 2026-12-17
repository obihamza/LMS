// Shared vocabulary, so the same record is named the same way on every page.
export const assessmentType = (t) => ({
  assignment: t('واجب', 'Assignment'), project: t('مشروع', 'Project'), quiz: t('كويز', 'Quiz'), exam: t('امتحان', 'Exam'),
})

export const attendanceStatus = (t) => ({
  present: [t('حاضر', 'Present'), 'ok'], late: [t('متأخر', 'Late'), 'warn'], absent: [t('غائب', 'Absent'), 'bad'], excused: [t('بعذر', 'Excused'), 'info'],
})

export const taskState = (t) => ({
  open: [t('مفتوح', 'Open'), 'info'], draft: [t('مسودة', 'Draft'), 'idle'], returned: [t('أُعيد للتعديل', 'Sent back'), 'warn'], in_progress: [t('قيد الحل', 'In progress'), 'warn'], submitted: [t('سُلم', 'Submitted'), 'ok'],
  graded: [t('صُحح', 'Graded'), 'ok'], overdue: [t('فات موعده', 'Overdue'), 'bad'], scheduled: [t('مجدول', 'Scheduled'), 'idle'], awaiting: [t('بانتظار العلامة', 'Awaiting grade'), 'idle'],
})

export const userStatus = (t) => ({
  active: [t('فعال', 'Active'), 'ok'], pending: [t('بانتظار الموافقة', 'Pending'), 'warn'], suspended: [t('موقوف', 'Suspended'), 'bad'], rejected: [t('مرفوض', 'Rejected'), 'bad'],
})

export const courseStatus = (t) => ({
  draft: [t('مسودة', 'Draft'), 'idle'], pending: [t('بانتظار الاعتماد', 'Pending approval'), 'warn'], published: [t('منشور', 'Published'), 'ok'], archived: [t('مؤرشف', 'Archived'), 'idle'],
})

export const roleName = (t) => ({ student: t('طالب', 'Student'), instructor: t('مدرّس', 'Instructor'), admin: t('مركز الحاسوب', 'Computer Center') })

export const riskLevel = (t) => ({ ok: [t('منتظم', 'On track'), 'ok'], watch: [t('يحتاج متابعة', 'Watch'), 'warn'], high: [t('يحتاج دعماً', 'Needs support'), 'bad'] })

export const riskReason = (t, reason) => ({
  grade: t(`العلامة الحالية ${reason.value}%`, `Current grade ${reason.value}%`),
  absence_near: t(`الغيابات: ${reason.value}، قريب من الحد`, `${reason.value} absences, close to the limit`),
  absence_over: t(`الغيابات: ${reason.value}، تجاوز الحد`, `${reason.value} absences, over the limit`),
  missing: t(`أعمال لم تُسلم: ${reason.value}`, `Missing work: ${reason.value}`),
})[reason.code]

export const waitingKind = (t) => ({ submission: t('تصحيح', 'Grading'), excuse: t('أعذار', 'Excuses'), message: t('رسائل', 'Messages') })

export const paymentStatus = (t) => ({
  pending: [t('قيد الدفع', 'In progress'), 'warn'], paid: [t('مدفوع', 'Paid'), 'ok'], failed: [t('لم تنجح', 'Failed'), 'bad'], expired: [t('انتهت المهلة', 'Expired'), 'idle'], refunded: [t('رُدّ المبلغ', 'Refunded'), 'info'],
})
