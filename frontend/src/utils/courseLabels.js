// Display-only translations for the sample curriculum. Keep stored and editable values intact.
const titles = new Map([
  ['فتح باب السحب والإضافة', 'Course add/drop period is open'],
  ['يمكنكم تعديل جداولكم من صفحة المساقات حتى نهاية الأسبوع. للاستفسار راسلوا مركز الحاسوب.', 'You can change your schedule on the Courses page until the end of the week. Contact the Computer Center with any questions.'],
  ['نتائج منتصف الفصل', 'Midterm results'],
  ['سيتوقف النظام ساعتين فجر الجمعة لتحديث الخوادم. احفظوا أعمالكم قبل ذلك.', 'The system will be offline for two hours early on Friday for server updates. Save your work beforehand.'],
  ['تستضيف الجامعة أكثر من ثلاثين مؤسسة في القاعة الرئيسية. أحضروا سيرتكم الذاتية.', 'The university is hosting more than 30 organizations in the main hall. Bring your CV.'],
  ['راجعوا مواعيد امتحاناتكم وقاعاتها من التقويم الأكاديمي.', 'Check the academic calendar for exam times and rooms.'],
  ['سنخصص آخر عشرين دقيقة من المحاضرة القادمة لأسئلتكم عن الواجب. اكتبوا أسئلتكم مسبقاً.', 'We will spend the last 20 minutes of the next lecture on assignment questions. Write down your questions in advance.'],
  ['نُشرت العلامات. من يرغب بمراجعة ورقته فليحضر في الساعات المكتبية هذا الأسبوع.', 'Grades have been published. Come to office hours this week to review your paper.'],
  ['صيانة مجدولة للنظام', 'Scheduled maintenance'],
  ['يوم التوظيف السنوي', 'Annual career fair'],
  ['المتغيرات وأنواع البيانات', 'Variables and Data Types'],
  ['الشروط والحلقات', 'Conditions and Loops'],
  ['الدوال', 'Functions'],
  ['القوائم والقواميس', 'Lists and Dictionaries'],
  ['تحليل التعقيد', 'Complexity Analysis'],
  ['القوائم المترابطة', 'Linked Lists'],
  ['المكدس والطابور', 'Stacks and Queues'],
  ['الأشجار الثنائية', 'Binary Trees'],
  ['نموذج الكيانات والعلاقات', 'Entity–Relationship Model'],
  ['التطبيع', 'Normalization'],
  ['الاستعلام بلغة SQL', 'SQL Queries'],
  ['المعاملات', 'Transactions'],
  ['طبقات الشبكة', 'Network Layers'],
  ['العناوين والتوجيه', 'Addressing and Routing'],
  ['طبقة النقل', 'Transport Layer'],
  ['أمن الشبكات', 'Network Security'],
  ['جمع المتطلبات', 'Requirements Gathering'],
  ['نماذج التطوير', 'Development Models'],
  ['التصميم المعماري', 'Architectural Design'],
  ['الاختبار والجودة', 'Testing and Quality'],
  ['بنية صفحات الويب', 'Web Page Structure'],
  ['الواجهات بالمكونات', 'Component-Based Interfaces'],
  ['واجهات REST', 'REST APIs'],
  ['أمن تطبيقات الويب', 'Web Application Security'],
  ['نطاق المشروع', 'Project Scope'],
  ['تقدير الجهد', 'Effort Estimation'],
  ['إدارة المخاطر', 'Risk Management'],
  ['متابعة التقدم', 'Progress Tracking'],
  ['قانون أوم', 'Ohm’s Law'],
  ['قوانين كيرشوف', 'Kirchhoff’s Laws'],
  ['التوالي والتوازي', 'Series and Parallel Circuits'],
  ['دوائر التيار المتناوب', 'AC Circuits'],
  ['أنظمة العد', 'Number Systems'],
  ['البوابات المنطقية', 'Logic Gates'],
  ['الدوائر التوافقية', 'Combinational Circuits'],
  ['الدوائر التتابعية', 'Sequential Circuits'],
  ['متجهات القوى', 'Force Vectors'],
  ['العزوم', 'Moments'],
  ['اتزان الأجسام', 'Equilibrium of Bodies'],
  ['الجمالونات', 'Trusses'],
  ['التخطيط', 'Planning'],
  ['التنظيم', 'Organizing'],
  ['القيادة والتحفيز', 'Leadership and Motivation'],
  ['الرقابة', 'Control'],
  ['سلوك المستهلك', 'Consumer Behavior'],
  ['تقسيم السوق', 'Market Segmentation'],
  ['المزيج التسويقي', 'Marketing Mix'],
  ['قياس الأداء التسويقي', 'Marketing Performance Measurement'],
  ['المعادلة المحاسبية', 'Accounting Equation'],
  ['القيد المزدوج', 'Double-Entry Bookkeeping'],
  ['ميزان المراجعة', 'Trial Balance'],
  ['القوائم المالية', 'Financial Statements'],
  ['تصنيف التكاليف', 'Cost Classification'],
  ['نقطة التعادل', 'Break-Even Point'],
  ['تكلفة الأوامر', 'Job Order Costing'],
  ['الموازنات', 'Budgets'],
  ['النهايات والاتصال', 'Limits and Continuity'],
  ['المشتقة', 'Derivatives'],
  ['تطبيقات الاشتقاق', 'Applications of Derivatives'],
  ['التكامل', 'Integration'],
  ['وصف البيانات', 'Describing Data'],
  ['الاحتمال', 'Probability'],
  ['التوزيع الطبيعي', 'Normal Distribution'],
  ['اختبار الفرضيات', 'Hypothesis Testing'],
  ['بناء الفقرة', 'Paragraph Structure'],
  ['القراءة النقدية', 'Critical Reading'],
  ['التلخيص وإعادة الصياغة', 'Summarizing and Paraphrasing'],
  ['العرض الشفوي', 'Oral Presentation'],
  ['تحليل القارئ', 'Audience Analysis'],
  ['كتابة التقارير', 'Report Writing'],
  ['كتابة التعليمات', 'Writing Instructions'],
  ['المراجعة والتحرير', 'Revision and Editing'],
  ['الكويز الأول', 'Quiz 1'],
  ['الكويز الثاني', 'Quiz 2'],
  ['امتحان منتصف الفصل', 'Midterm exam'],
  ['الامتحان النهائي', 'Final exam'],
  ['مشروع المساق', 'Course project'],
  ['كيف تستخدم صفحة المساق', 'How to use the course page'],
  ['مراجعة قبل الواجب الثاني', 'Review before assignment 2'],
  ['بداية الامتحانات النهائية', 'Final exams begin'],
])

const prefixes = new Map([
  ['محاضرة', 'Lecture'], ['قراءة', 'Reading'], ['تمرين', 'Exercise'],
  ['الواجب الأول', 'Assignment 1'], ['الواجب الثاني', 'Assignment 2'],
])

export function courseLabel(value) {
  if (!value || typeof value !== 'string') return value
  if (titles.has(value)) return titles.get(value)
  const room = /^قاعة( الامتحانات)? (\d+)$/.exec(value)
  if (room) return (room[1] ? 'Exam hall ' : 'Room ') + room[2]
  const [prefix, topic, ...rest] = value.split(': ')
  if (!rest.length && prefixes.has(prefix) && titles.has(topic)) {
    return prefixes.get(prefix) + ': ' + titles.get(topic)
  }
  return value
}

const demoNames = new Map([
  ['رنا العبدالله', 'Rana Al-Abdullah'],
  ['د. سامر الخطيب', 'Dr. Samer Al-Khatib'],
  ['د. لينا حداد', 'Dr. Lina Haddad'],
  ['د. مروان زيدان', 'Dr. Marwan Zidan'],
  ['د. هبة قاسم', 'Dr. Hiba Qasem'],
  ['د. طارق النجار', 'Dr. Tareq Al-Najjar'],
  ['د. عمر الشريف', 'Dr. Omar Sharif'],
  ['د. نادية منصور', 'Dr. Nadia Mansour'],
  ['د. باسل عودة', 'Dr. Basel Odeh'],
  ['د. ريم الصالح', 'Dr. Reem Al-Saleh'],
  ['د. فادي جبر', 'Dr. Fadi Jaber'],
  ['د. سلمى درويش', 'Dr. Salma Darwish'],
  ['د. كارين سمعان', 'Dr. Karin Samaan'],
  ['سارة المصري', 'Sara Al-Masri'],
])

export function displayName(record, lang) {
  if (!record) return ''
  const name = typeof record === 'string' ? record : record.name
  if (lang === 'en') return record.name_en || demoNames.get(name) || name
  return name === 'Demo Instructor' ? 'مدرّس تجريبي' : name
}
