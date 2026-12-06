const INTERVIEW_EXAMPLE =
  '디자인 스튜디오 면접에 이 니트 재킷, 괜찮을까요? / Would this knit jacket work for a design studio interview? (FACt.Smack · AI 예시/example)';

const INTERVIEW_QUESTION = {
  ko: '디자인 스튜디오 면접에 이 재킷, 괜찮을까요? · AI 예시',
  zh: '这件针织外套适合去设计工作室面试吗？ · AI 示例',
  es: '¿Una chaqueta de punto para una entrevista en un estudio de diseño? · Ejemplo con IA',
  en: 'Knit jacket for a design studio interview? · AI example',
};

/** Only rewrite the team's published bilingual example. Member questions are free text. */
export function localizeExampleQuestion(question, locale) {
  if (question !== INTERVIEW_EXAMPLE) return question;
  return INTERVIEW_QUESTION[locale] ?? INTERVIEW_QUESTION.en;
}
