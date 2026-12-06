export const BRAND_SPLASH_DURATION_MS = 2500;

export const brandTaglines = [
  {es: 'Una foto, otra perspectiva.', zh: '一张照片，多种视角。', ko: '사진 한 장, 새로운 시선.', en: 'One photo. A fresh perspective.'},
  {es: 'Da tu opinión. No hay una respuesta correcta.', zh: '凭感觉选，没有标准答案。', ko: '내 느낌대로, 부담 없이 한 표.', en: 'One opinion. No right answer.'},
  {es: 'Otra mirada para elegir tu foto.', zh: '给选照片多一个视角。', ko: '사진 선택에 다른 시선을 더해요.', en: 'A fresh perspective on your photo.'},
  {es: 'Empieza con una valoración.', zh: '从一次评价开始。', ko: '평가 한 번으로 시작해 보세요.', en: 'Start with one rating.'},
  {es: 'Ayuda a alguien a elegir su foto.', zh: '帮别人选张合适的照片。', ko: '다른 사람의 사진 선택을 도와주세요.', en: 'Help someone choose their photo.'},
  {es: 'Mira tu foto con otros ojos.', zh: '换个角度看自己的照片。', ko: '내 사진도 다른 시선으로 만나보세요.', en: 'See your photo through other eyes.'},
  {es: 'Comparte una foto cuando quieras.', zh: '准备好时再分享照片。', ko: '사진은 원할 때 올리면 돼요.', en: 'Share a photo when you are ready.'},
  {es: 'Cuenta qué impresión te dio la foto.', zh: '说说你对照片的第一印象。', ko: '오늘의 사진에 의견을 더해요.', en: 'Add your perspective to a photo.'},
  {es: 'Mira una foto a la vez.', zh: '从一张照片慢慢看。', ko: '한 장부터 천천히 살펴보세요.', en: 'Take it one photo at a time.'},
  {es: 'Mira la foto y comparte tu impresión.', zh: '一起看照片，分享你的想法。', ko: '함께 보고, 내 느낌을 나눠요.', en: 'Take a look. Share your perspective.'},
];

/** Select once per app entry so locale changes never reshuffle the splash message. */
export function selectBrandTagline(random = Math.random) {
  return brandTaglines[Math.floor(random() * brandTaglines.length)] ?? brandTaglines[0];
}
