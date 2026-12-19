import { localeHome } from './locale.js';
/** Public facts only, shared by the static HTML and the visible signed-out view. */
export const DISCOVERY_CONTENT = {
  es: {
    title: 'FACt.Smack | Opiniones sobre fotos y atuendos',
    description: 'Valora un atuendo sin registrarte. Comparte una foto de tu look o de perfil y pide opiniones sobre tu ropa a personas reales.',
    heading: 'Opiniones sobre fotos y atuendos',
    intro: 'FACt.Smack es una comunidad de fotos y videos. Comparte un atuendo o una foto de perfil con una pregunta y recibe opiniones de otros miembros: sí o no, o una estimación de la edad aparente.',
    safety: 'Google usa tu correo y datos básicos de perfil para autenticarte. FACt.Smack no genera imágenes ni videos con IA. Se prohíbe el contenido ilegal y el contenido sexual no consentido.',
    faqHeading: 'Preguntas frecuentes',
    faq: [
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
    title: 'FACt.Smack｜照片、穿搭与头像反馈',
    description: '无需登录即可体验穿搭评价。分享日常穿搭或头像照片，向真实用户征求搭配建议和照片点评。',
    heading: '一起看看照片、穿搭和头像',
    intro: 'FACt.Smack 是一个照片和短视频社区。带着问题分享日常穿搭或头像，收集其他会员的二选一意见或年龄估计。',
    safety: 'Google 登录使用邮箱和基本资料验证账号。FACt.Smack 不提供 AI 图像或视频生成。禁止违法内容及未经同意的色情内容。',
    faqHeading: '常见问题',
    faq: [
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
    title: 'FACt.Smack | Photo & Outfit Feedback',
    description: 'Try rating an outfit photo online without an account. Share your outfit or profile photo and get feedback from real people on FACt.Smack.',
    heading: 'Photo and outfit feedback from real people',
    intro: 'FACt.Smack is a photo and video community. Share your everyday looks, outfits and profile photos with a question, receive subjective YES/NO or perceived-age feedback from other members, and view the collected results.',
    safety: 'Google sign-in is used to authenticate your account with your email and basic profile. FACt.Smack does not generate AI images or videos. Unlawful and non-consensual sexual content is prohibited.',
    faqHeading: 'Questions about FACt.Smack',
    faq: [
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
    title: 'FACt.Smack | 사진·코디·프로필 피드백',
    description: '로그인 없이 코디 평가를 체험해 보세요. 내 데일리룩, 옷차림이나 프로필 사진을 공유하고 실제 사람들의 의견을 받아보세요.',
    heading: '사람들이 전하는 사진·코디·프로필 피드백',
    intro: 'FACt.Smack은 사진·영상 커뮤니티입니다. 오늘의 모습, 코디나 프로필 사진을 질문과 함께 공유하고, 다른 회원의 주관적인 호감·비호감 또는 예상 나이 평가를 모아 결과를 확인하세요.',
    safety: 'Google 로그인은 이메일과 기본 프로필로 계정을 인증하는 데 사용합니다. FACt.Smack은 AI 이미지·영상 생성 서비스가 아니며, 불법 콘텐츠와 동의 없는 성적 콘텐츠는 금지합니다.',
    faqHeading: 'FACt.Smack 자주 묻는 질문',
    faq: [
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
