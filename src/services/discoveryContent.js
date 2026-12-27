import { localeHome } from './locale.js';
/** Public facts only, shared by the static HTML and the visible signed-out view. */
export const DISCOVERY_CONTENT = {
  es: {
    title: '¿Qué tal mi look? Fotos de perfil y edad | FACt.Smack',
    description: 'Pide opiniones sobre tu ropa, tu outfit para una cita o tu foto de perfil. Prueba a valorar un look y a adivinar la edad en una foto sin registrarte.',
    heading: '¿Me queda bien este look? ¿Qué foto de perfil elijo?',
    intro: 'Comparte una foto de tu ropa o de tu perfil con una pregunta. Otros miembros pueden votar sí o no, o decirte qué edad aparentas en esa foto.',
    safety: 'Google usa tu correo y datos básicos de perfil para autenticarte. FACt.Smack no genera imágenes ni videos con IA. Se prohíbe el contenido ilegal y el contenido sexual no consentido.',
    faqHeading: 'Preguntas frecuentes',
    ageLabel: 'Probar a adivinar la edad',
    faq: [
      ['¿Dónde puedo pedir una opinión sobre mi outfit?', 'Entra en FACt.Smack, sube una foto y pregunta algo concreto, como «¿Va bien esta camisa con los vaqueros?». Podrás ver el porcentaje de votos a favor y en contra.'],
      ['¿Puedo preguntar por mi ropa de gimnasio?', 'Elige la categoría de deporte y pregunta por la combinación que llevas. Por ejemplo, «¿Van bien estas mallas con esta camiseta?».'],
      ['¿Cuántos años aparento en esta foto?', 'Elige la valoración de edad para saber qué edad te estiman otras personas a primera vista. Puedes probar con una foto de ejemplo sin registrarte.'],
      ['¿Puedo probar una valoración sin cuenta?', 'Sí. Valora una foto de ejemplo sin iniciar sesión. Las respuestas de prueba no se guardan.'],
      ['¿Pueden votar mis amigos sin registrarse?', 'Sí. Inicia sesión para publicar una foto pública con valoración de sí o no y crea un enlace de invitación válido durante 7 días. Tus amigos pueden votar desde el enlace sin crear una cuenta. La foto sigue siendo pública.'],
      ['¿Cómo puedo pedir una opinión?', 'Inicia sesión con Google o correo, elige una categoría y comparte una foto o un video con tu pregunta.'],
      ['¿Las valoraciones son objetivas?', 'Son opiniones personales. No son estándares objetivos de apariencia, una verificación de edad ni asesoramiento profesional.'],
      ['¿Puedo eliminar una publicación?', 'Puedes eliminar tus publicaciones y los archivos adjuntos. Los registros de denuncias y revisiones se conservan según la política de privacidad.'],
    ],
    practiceLabel: 'Probar una valoración sin cuenta',
    inviteLabel: 'Crear un enlace para pedir opiniones',
    comparisonGuideLabel: "Comparar servicios de opiniones sobre fotos",
    dateGuideLabel: "Qué ropa llevar a una primera cita",
    interviewGuideLabel: 'Cómo vestir para una primera entrevista de trabajo',
    guideLabel: 'Guía para elegir una foto de perfil profesional',
    policyLabels: ['Privacidad', 'Condiciones', 'Seguridad y denuncias'],
  },
  zh: {
    title: '穿搭点评、头像选择和猜年龄｜FACt.Smack',
    description: '这身衣服适合约会或上班吗？上传穿搭照或头像，听听其他人的意见。无需登录即可体验穿搭评价和看照片猜年龄。',
    heading: '这身穿搭怎么样？头像选哪张？',
    intro: '发一张日常穿搭照或头像，附上一个问题，让其他会员投票。也可以问问大家，单看这张照片你像几岁。',
    safety: 'Google 登录使用邮箱和基本资料验证账号。FACt.Smack 不提供 AI 图像或视频生成。禁止违法内容及未经同意的色情内容。',
    faqHeading: '常见问题',
    ageLabel: '试试猜年龄',
    faq: [
      ['在哪里可以请别人点评穿搭？', '登录 FACt.Smack，上传一张照片，问一个具体的问题，比如“这件衬衫配牛仔裤好看吗？”你可以查看其他会员的投票比例。'],
      ['健身穿搭也能问吗？', '选择运动分类，围绕照片里的搭配提问，比如“这件运动上衣和瑜伽裤的颜色搭吗？”'],
      ['看照片能猜我几岁吗？', '选择猜年龄，让其他人按第一印象估计照片里的人看起来多大。结果是主观感受。你可以先用示例照片体验，无需登录。'],
      ['不注册也能体验评价吗？', '可以。无需登录即可评价示例照片，体验答案不会保存。'],
      ['朋友不注册也能给穿搭照片投票吗？', '可以。登录后发布一张公开的二选一照片并创建有效期为 7 天的邀请链接，朋友通过链接无需注册即可投票。照片仍是公开的。'],
      ['怎样征求意见？', '使用邮箱或 Google 登录，选择类别，上传照片或短视频并附上问题。'],
      ['评价是客观判断吗？', '评价和年龄估计是个人观点，不代表客观外貌标准、真实年龄验证或专业意见。'],
      ['可以删除发布的内容吗？', '可以删除自己的内容以及相关媒体。举报与审核记录的处理遵循隐私声明。'],
    ],
    practiceLabel: '免登录体验穿搭评价',
    inviteLabel: '创建链接，邀请朋友评价',
    comparisonGuideLabel: "照片评价平台比较",
    dateGuideLabel: "第一次约会怎么穿？",
    interviewGuideLabel: '第一次面试怎么穿？',
    guideLabel: '工作头像选择指南',
    policyLabels: ['隐私政策', '使用条款', '安全与举报'],
  },
  en: {
    title: 'Rate My Outfit, Profile Photo & Age Guess | FACt.Smack',
    description: 'Ask real people about your outfit, date look or profile picture. Try a sample outfit check or guess the age in a photo without signing in.',
    heading: 'Get feedback on your outfit or profile photo',
    intro: 'Does this outfit suit me? Post a photo with one question and get yes or no votes from other members. You can also ask how old you look in a photo and see their estimates.',
    safety: 'Google sign-in is used to authenticate your account with your email and basic profile. FACt.Smack does not generate AI images or videos. Unlawful and non-consensual sexual content is prohibited.',
    faqHeading: 'Questions about FACt.Smack',
    ageLabel: 'Try guessing an age',
    faq: [
      ['Where can I get a second opinion on my outfit?', 'Sign in to FACt.Smack, upload a photo and ask one question, such as “Does this shirt go with these jeans?” See the share of yes and no votes from other members.'],
      ['Can I ask about a gym outfit?', 'Choose the fitness category and ask about the combination you’re wearing. Try “Do these leggings go with this top?” to make it easy to answer.'],
      ['How old do I look in this photo?', 'Choose age guessing to ask other people for their first impressions. Their estimates reflect how the photo looks to them. Try it with a sample portrait before signing in.'],
      ['Can I try rating a photo without an account?', 'Yes. Rate a sample photo without signing in. Practice answers aren’t saved.'],
      ['Can friends vote on my outfit photo without signing up?', 'Yes. Sign in, publish a public YES/NO photo and create a 7-day invitation link. Friends can vote through that link without creating an account. The photo remains public.'],
      ['How can I get feedback on a photo or outfit?', 'Sign in with Google or email, choose a category, and share a photo or video with your question. Other members can leave feedback.'],
      ['Are the ratings an objective assessment?', 'No. YES/NO choices and perceived-age estimates reflect individual opinions, not objective attractiveness, verified age or professional advice.'],
      ['Can I delete what I post?', 'Yes. You can delete your own posts and their attached media. Separate report and review records follow the retention rules in the Privacy Notice.'],
    ],
    practiceLabel: 'Try an outfit rating without an account',
    inviteLabel: 'Create a link to ask friends',
    comparisonGuideLabel: "Compare photo feedback services",
    dateGuideLabel: "What to Wear on a First Date",
    interviewGuideLabel: 'What to Wear to a First Job Interview',
    guideLabel: 'Professional profile photo guide',
    policyLabels: ['Privacy', 'Terms', 'Safety & reports'],
  },
  ko: {
    title: '오늘 코디 어때? 옷차림·프사·나이 평가 | FACt.Smack',
    description: '데일리룩, 소개팅 코디, 출근룩이나 프로필 사진이 어울리는지 실제 사람에게 물어보세요. 로그인 없이 예시 사진으로 코디 평가와 나이 맞히기를 체험할 수 있어요.',
    heading: '코디와 프로필 사진, 다른 사람 눈에는 어때요?',
    intro: '이 옷 나한테 어울려? 오늘 입은 옷이나 프로필 사진에 질문을 붙여 올리면 다른 회원이 예 또는 아니요로 답해요. 사진 속 첫인상으로 몇 살처럼 보이는지도 물어볼 수 있어요.',
    safety: 'Google 로그인은 이메일과 기본 프로필로 계정을 인증하는 데 사용합니다. FACt.Smack은 AI 이미지·영상 생성 서비스가 아니며, 불법 콘텐츠와 동의 없는 성적 콘텐츠는 금지합니다.',
    faqHeading: 'FACt.Smack 자주 묻는 질문',
    ageLabel: '나이 맞히기 체험',
    faq: [
      ['오늘 입은 옷, 어디서 평가받을 수 있나요?', 'FACt.Smack에서 로그인 후 데일리룩 사진 한 장에 질문을 붙여 올리세요. “이 셔츠에 청바지가 어울리나요?”처럼 한 가지를 묻고 예·아니요 응답 비율을 확인할 수 있어요.'],
      ['운동복 코디도 물어볼 수 있나요?', '운동 카테고리에서 “이 티셔츠와 레깅스 색이 잘 맞나요?”처럼 사진 속 조합을 물어보세요.'],
      ['사진으로 몇 살처럼 보이는지 물어볼 수 있나요?', '나이 평가를 선택하면 다른 사람이 사진을 보고 예상 나이를 답해요. 결과는 첫인상에 대한 의견이에요. 로그인 없이 예시 사진으로 먼저 해볼 수 있어요.'],
      ['로그인 없이 사진 평가를 체험할 수 있나요?', '네. 예시 사진은 로그인 없이 평가할 수 있고 체험 답변은 저장되지 않아요.'],
      ['친구가 가입 없이 내 코디 사진에 투표할 수 있나요?', '네. 로그인 후 전체 공개 YES/NO 사진을 올리고 7일 동안 사용할 수 있는 초대 링크를 만들면 친구는 가입 없이 링크에서 평가할 수 있어요. 사진은 전체 공개 상태입니다.'],
      ['사진이나 코디에 대한 피드백은 어떻게 받나요?', 'Google 또는 이메일로 로그인한 뒤 카테고리를 선택하고 질문과 사진·영상을 공유하세요. 다른 회원들이 피드백을 남길 수 있습니다.'],
      ['평가는 객관적인 판단인가요?', '아니요. 호감·비호감과 예상 나이는 참여자 개인의 의견이며, 객관적인 외모 판단·실제 나이 인증·전문적인 조언이 아닙니다.'],
      ['게시한 콘텐츠를 삭제할 수 있나요?', '네. 본인 게시물과 연결 미디어를 삭제할 수 있습니다. 별도 신고·검토 기록은 개인정보 처리방침의 보존 기준을 따릅니다.'],
    ],
    practiceLabel: '로그인 없이 코디 평가 체험하기',
    inviteLabel: '친구에게 평가받는 링크 만들기',
    comparisonGuideLabel: "사진 평가 서비스 비교",
    dateGuideLabel: "소개팅 코디, 첫 만남에 뭐 입지?",
    interviewGuideLabel: '첫 면접 복장 고르는 법',
    guideLabel: '업무용 프로필 사진 가이드',
    policyLabels: ['개인정보 처리방침', '이용약관', '안전·신고'],
  },
};
const escape = (v) => v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function renderDiscoveryBody(locale) {
  const c = DISCOVERY_CONTENT[locale];
  const home = localeHome(locale);
  return `<main style="max-width:640px;margin:48px auto;padding:24px;font-family:Arial,sans-serif;line-height:1.7">
        <h1>${escape(c.heading)}</h1><p>${escape(c.intro)}</p><p>${escape(c.safety)}</p>
        <p><a href="${home}?demo=outfit${locale === 'en' ? '&amp;locale=en' : ''}">${escape(c.practiceLabel)}</a> · <a href="${home}?intent=upload${locale === 'en' ? '&amp;locale=en' : ''}">${escape(c.inviteLabel)}</a></p>
        <p><a href="${home}?demo=age${locale === 'en' ? '&amp;locale=en' : ''}">${escape(c.ageLabel)}</a></p>
        <h2>${escape(c.faqHeading)}</h2>
        ${c.faq.map(([q, a]) => `<details><summary>${escape(q)}</summary><p>${escape(a)}</p></details>`).join('\n        ')}
        <p>${['privacy', 'terms', 'safety'].map((p, i) => `<a href="${home}?policy=${p}">${escape(c.policyLabels[i])}</a>`).join(' · ')}</p>
        <p><a href="${home}guides/how-to-choose-a-profile-photo">${escape(c.guideLabel)}</a></p>
        <p><a href="${home}guides/compare-photo-feedback-services">${escape(c.comparisonGuideLabel)}</a></p>
        <p><a href="${home}guides/what-to-wear-on-a-first-date">${escape(c.dateGuideLabel)}</a></p>
        <p><a href="${home}guides/what-to-wear-to-a-job-interview">${escape(c.interviewGuideLabel)}</a></p>
        <nav aria-label="Language"><a href="/" hreflang="en" lang="en">English</a> · <a href="/ko/" hreflang="ko" lang="ko">한국어</a> · <a href="/zh/" hreflang="zh-Hans" lang="zh-Hans">简体中文</a> · <a href="/es/" hreflang="es" lang="es">Español</a></nav>
      </main>`;
}
