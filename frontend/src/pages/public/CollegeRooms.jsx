import { useState } from 'react'
import { Lightbulb, Plus } from '@phosphor-icons/react'

export function Interior({ index, t }) {
  const [point, setPoint] = useState(null)
  const places = [
    [[50,75,t('التجارة الدولية','International trade'),t('تتبّع رحلة المنتج من بلد التصنيع إلى السوق العالمي.','Trace a product from its origin to the global market.')],
     [51,60,t('مكتب الاستقبال','Reception'),t('هنا تبدأ جولتك في قسمي المحاسبة وإدارة الأعمال.','Explore accounting and business administration.')]],
    [[46,56,t('الجسر المعلّق','Suspension bridge'),t('تنقل الكابلات وزن سطح الجسر إلى الأبراج والمراسي.','The cables transfer deck loads to the towers and anchorages.')],
     [82,45,t('لوحة الرسم','Drafting board'),t('قارن مواقع الأبراج في المخطط مع النموذج على الطاولة.','Compare tower positions on the plan and the model.')]],
    [[49,65,t('طاولة المطالعة','Reading table'),t('مساحة هادئة للقراءة الفردية ومراجعة المراجع.','A quiet spot for independent reading and research.')],
     [78,40,t('رفوف المراجع','Reference stacks'),t('استكشف مراجع الرياضيات واللغة الإنجليزية.','Explore mathematics and English reference books.')]],
    [[51,62,t('محطة البرمجة','Coding station'),t('هنا يكتب الطلبة البرامج ويختبرونها.','Students write and test software here.')],
     [53,42,t('غرفة الخوادم','Server room'),t('تربط الشبكة أجهزة المختبر بالخوادم خلف الزجاج.','The lab computers connect to the servers behind the glass.')]],
  ][index]
  const [dim, setDim] = useState(false)
  return <>
    <span aria-hidden className="room-shade" data-dim={dim}/>
    <button type="button" className="fixture" aria-pressed={!dim} aria-label={t('إضاءة الغرفة','Room lighting')} onClick={()=>setDim(!dim)}>
      <Lightbulb weight={dim?'regular':'fill'}/>
    </button>
    {places.map(([x,y,title],i)=><button key={i} type="button" className="point" aria-expanded={point===i}
      aria-label={title} style={{left:x+'%',top:y+'%'}} onClick={()=>setPoint(point===i?null:i)}><Plus weight="bold"/></button>)}
    {point!==null && <div role="status" className="exhibit" style={{top:places[point][1]>50?'16%':'70%'}}>
      <strong>{places[point][2]}</strong><span>{places[point][3]}</span>
    </div>}
  </>
}
