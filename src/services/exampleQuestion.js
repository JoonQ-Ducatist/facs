const INTERVIEW_EXAMPLE =
  '디자인 스튜디오 면접에 이 니트 재킷, 괜찮을까요? / Would this knit jacket work for a design studio interview? (FACt.Smack · AI 예시/example)';

const INTERVIEW_QUESTION = {
  ko: '디자인 스튜디오 면접에 이 재킷, 괜찮을까요? · AI 예시',
  zh: '这件针织外套适合去设计工作室面试吗？ · AI 示例',
  es: '¿Una chaqueta de punto para una entrevista en un estudio de diseño? · Ejemplo con IA',
  en: 'Knit jacket for a design studio interview? · AI example',
};

const TEAM_DEMOS = new Map([
  ['Does this navy suit and ivory blouse work for a presentation?', ['발표에 이 네이비 정장과 아이보리 블라우스가 어울리나요?', '这套藏青色西装和米白色衬衫适合做演讲吗？', '¿Quedan bien este traje azul marino y esta blusa marfil para una presentación?']],
  ['Does this overshirt and black tee work for a casual office day?', ['편한 출근룩으로 이 오버셔츠와 검은 티셔츠가 어울리나요?', '这件衬衫外套和黑色 T 恤适合休闲通勤吗？', '¿Van bien esta sobrecamisa y esta camiseta negra para un día informal en la oficina?']],
  ['Does this blue training tee suit me?', ['이 파란 운동 티셔츠가 저에게 어울리나요?', '这件蓝色运动 T 恤适合我吗？', '¿Me queda bien esta camiseta deportiva azul?']],
  ['How old do I look in this rooftop selfie?', ['이 옥상 셀카에서 몇 살로 보이나요?', '这张天台自拍里，我看起来几岁？', '¿Qué edad aparento en esta selfie en la azotea?']],
  ['Would this outdoor selfie make a good first impression?', ['이 야외 셀카가 좋은 첫인상을 주나요?', '这张户外自拍能给人留下好印象吗？', '¿Esta selfie al aire libre da una buena primera impresión?']],
  ['Would you choose this as a profile photo?', ['이 사진을 프로필 사진으로 고를 건가요?', '你会选这张照片当头像吗？', '¿Elegirías esta foto como imagen de perfil?']],
  ['Does this olive tee and grey leggings combination work for the gym?', ['올리브색 티셔츠와 회색 레깅스 조합, 헬스장에 어울리나요?', '这件橄榄绿 T 恤配灰色紧身裤，适合去健身房吗？', '¿Van bien esta camiseta verde oliva y estos leggings grises para el gimnasio?']],
  ['What age would you guess after a workout?', ['운동 후 모습이 몇 살로 보이나요?', '从这张运动后的照片看，我像几岁？', '¿Qué edad aparento después de entrenar?']],
  ['Would this outfit work for a first date?', ['이 코디가 첫 데이트에 어울리나요?', '这套穿搭适合第一次约会吗？', '¿Este atuendo queda bien para una primera cita?']],
  ['Does this sweater suit a relaxed coffee break?', ['이 스웨터가 편하게 커피 마시러 갈 때 어울리나요?', '这件毛衣适合轻松地去喝杯咖啡吗？', '¿Este suéter va bien para salir a tomar un café informal?']],
]);

/** Localize known team examples. Keep other questions as entered. */
const DEMO_AUTHORS = new Set([
  "mia_demo1", "ethan_demo2", "chloe_demo3", "noah_demo4", "sofia_demo5",
  "liam_demo6", "ava_demo7", "oliver_demo8", "grace_demo9", "lucas_demo10",
]);

export function localizeExampleQuestion(question, locale, author) {
  if (question === INTERVIEW_EXAMPLE) return INTERVIEW_QUESTION[locale] ?? INTERVIEW_QUESTION.en;
  if (!DEMO_AUTHORS.has(author?.replace(/^@/, "").toLowerCase())) return question;
  const index = ['ko', 'zh', 'es'].indexOf(locale);
  return TEAM_DEMOS.get(question)?.[index] ?? question;
}
