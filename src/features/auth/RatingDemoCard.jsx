import { useRef, useState } from 'react';
import { referralSample, recordSample, sampleMessage } from './referralSample.js';
import { CHINESE_RATING_CHOICES, SPANISH_RATING_CHOICES } from '../growth/comparison.js';
import PracticeShare from './PracticeShare.jsx';
import AgeVotePanel from '../feed/AgeVotePanel.jsx';
import agePreview from '../../assets/rating-demo-age-preview.jpg?inline';
import outfitPreview from '../../assets/rating-demo-work-preview.jpg?inline';
import datePreview from '../../assets/rating-demo-date-preview.jpg?inline';

const agePhoto = `${import.meta.env.BASE_URL}guide-images/professional-profile-portrait.jpg`;
const outfitPhoto = `${import.meta.env.BASE_URL}guide-images/interview-outfit-light-blazer.jpg`;
const interviewQuestion = {
  en: 'Would this blazer and trousers work for a first interview?',
  ko: '이 재킷과 바지, 첫 면접에 어울리나요?',
  es: '¿Este atuendo va bien para una primera entrevista?',
  zh: '这件西装外套和长裤适合第一次面试吗？',
};
const datePhoto = `${import.meta.env.BASE_URL}guide-images/first-date-cafe-outfit.jpg`;
const dateQuestion = {
  en: 'Does this cream knit and trousers outfit suit a casual coffee date?',
  ko: '이 크림색 니트와 바지, 첫 카페 데이트에 어울리나요?',
  zh: '这套米白色针织衫和浅色长裤适合第一次咖啡约会吗？',
  es: '¿Este atuendo va bien para una primera cita en un café?',
};
const dateAlt = {
  en: 'AI example of an adult in a cream knit and light trousers meeting another adult outside a café',
  ko: '카페 앞에서 상대방과 만나는 크림색 니트와 밝은 바지 차림의 가상 성인',
  zh: 'AI 生成的虚构成年人穿米白色针织衫和浅色长裤在咖啡厅外与另一位成年人见面',
  es: 'Ejemplo generado por IA de una persona adulta con jersey crema y pantalón claro que se encuentra con otra persona adulta frente a un café',
};
const cropQuestions = {
  wide: {
    ko: '옷차림까지 보이는 이 구도, 업무용 프로필에 어울리나요?',
    en: 'Does this wider crop work for a professional profile?',
    zh: '能看到穿搭的这张照片适合做工作头像吗？',
    es: '¿Te convence este encuadre amplio para un perfil profesional?',
  },
  close: {
    ko: '얼굴을 가까이 담은 이 사진, 메신저 프사로 어울리나요?',
    en: 'Would you use this close-up as a chat avatar?',
    zh: '这张面部特写适合做聊天头像吗？',
    es: '¿Usarías este primer plano como foto de perfil en un chat?',
  },
};

const ageExample = { ageMin: 20, ageMax: 65 };

export default function RatingDemoCard({ locale, profilePractice = false, interviewPractice = false, datePractice = false, initialAge = false, onPracticeOpened, onPracticeCompleted, onContinueRating, onAskFriends }) {
  const [mode, setMode] = useState(initialAge ? 'age' : 'outfit');
  const [answer, setAnswer] = useState(null);
  const [sampleResult, setSampleResult] = useState(null);
  const submission = useRef(0);
  const en = locale === 'en';
  const chineseLabels = CHINESE_RATING_CHOICES[profilePractice ? 'profile' : 'outfit'];
  const spanishLabels = SPANISH_RATING_CHOICES[profilePractice ? 'profile' : 'outfit'];
  const answerLabels = {
    yes: (locale === 'es' ? spanishLabels[0] : locale === 'zh' ? chineseLabels[0] : en ? 'It works' : '어울려요'),
    no: locale === 'es' ? spanishLabels[1] : locale === 'zh' ? chineseLabels[1] : profilePractice
      ? (en ? 'I’d use another photo' : '다른 사진이 더 좋아요')
      : (en ? 'I’d choose another' : '다른 코디가 더 좋아요'),
  };
  const isAge = mode === 'age';
  const isProfile = profilePractice && !isAge;
  const crop = isProfile ? new URLSearchParams(window.location.search).get('crop') : null;
  const cropQuestion = crop === 'wide' || crop === 'close' ? cropQuestions[crop][locale] : null;
  const ratingType = isProfile ? 'profile' : mode;
  const referral = referralSample(window.location.search, ratingType);
  const usePortrait = isAge || isProfile;
  const hasAnswer = answer !== null;
  const question = isAge
    ? ((locale === 'es' ? "¿Qué edad aparenta esta persona?" : locale === 'zh' ? "这位看起来几岁？" : en ? 'How old does this person look?' : '몇 살로 보이나요?'))
    : isProfile
      ? cropQuestion ?? ((locale === 'es' ? "¿Usarías esta foto para tu perfil profesional?" : locale === 'zh' ? "这张适合做工作头像吗？" : en ? 'Would this work as a professional profile photo?' : '업무용 프로필 사진으로 어울리나요?'))
      : datePractice ? dateQuestion[locale] ?? dateQuestion.en
      : interviewPractice ? interviewQuestion[locale] ?? interviewQuestion.en
      : ((locale === 'es' ? "¿Te pondrías este look para ir a la oficina?" : locale === 'zh' ? "这套适合休闲通勤吗？" : en ? 'Would this outfit work for a casual office day?' : '이 코디, 편한 출근룩으로 어울리나요?'));

  function switchMode(nextMode) {
    if (nextMode === mode) return;
    submission.current++;
    setSampleResult(null);
    setMode(nextMode);
    setAnswer(null);
    onPracticeOpened?.(nextMode === 'outfit' && profilePractice ? 'profile' : nextMode);
  }

  function submitPracticeAnswer(value) {
    setAnswer(value);
    onPracticeCompleted?.(ratingType);
    if (!referral) return;
    const current = ++submission.current;
    setSampleResult({ pending: true });
    recordSample(referral, value).then(result => {
      if (current !== submission.current) return;
      if (result.choice) setAnswer(result.choice);
      setSampleResult(result);
    }).catch(() => {
      if (current === submission.current) setSampleResult({ failed: true });
    });
  }

  function answerMessage() {
    const choice = isAge ? ((locale === 'es' ? `${answer} años` : locale === 'zh' ? `${answer} 岁` : en ? `${answer} years` : `${answer}세`)) : answerLabels[answer];
    return (locale === 'es' ? `Tu elección: ${choice}` : locale === 'zh' ? `你的选择：${choice}` : en ? `You chose: ${choice}.` : `고른 답 · ${choice}`);
  }

  return (
    <section data-no-translate aria-labelledby="rating-demo-question" className="mx-auto w-full max-w-[37rem]">
      <div role="group" aria-label={(locale === 'es' ? "Seleccionar tipo de prueba" : locale === 'zh' ? "选择体验类型" : en ? 'Choose a practice rating' : '체험 평가 종류')} className="mb-2 grid grid-cols-2 gap-2">
        <button type="button" data-mode="outfit" aria-pressed={mode === 'outfit'} onClick={() => switchMode('outfit')} className="rating-demo__mode">{profilePractice ? ((locale === 'es' ? "Valoración de foto de perfil" : locale === 'zh' ? "头像评价" : en ? 'Profile photo' : '프로필 사진')) : ((locale === 'es' ? "Valoración de atuendo" : locale === 'zh' ? "穿搭评价" : en ? 'Outfit rating' : '코디 평가'))}</button>
        <button type="button" data-mode="age" aria-pressed={isAge} onClick={() => switchMode('age')} className="rating-demo__mode">{(locale === 'es' ? "Adivinar edad" : locale === 'zh' ? "猜年龄" : en ? 'Age guess' : '나이 평가')}</button>
      </div>
      <div data-mode={mode} className="rating-demo overflow-hidden rounded-2xl border border-[#d9d4c9] bg-[#fbfaf6] text-[#1b1c19] shadow-sm">
        <DemoPhoto
          key={mode}
          closeCrop={crop === 'close'}
          photo={usePortrait ? agePhoto : datePractice ? datePhoto : outfitPhoto}
          preview={usePortrait ? agePreview : datePractice ? datePreview : outfitPreview}
          width={!usePortrait && datePractice ? 590 : 600}
          height={!usePortrait && datePractice ? 1050 : 800}
          locale={locale}
          alt={usePortrait
            ? ((locale === 'es' ? "Retrato de adulto con traje oscuro generado por IA" : locale === 'zh' ? "AI 生成的深色西装成人肖像" : en ? 'AI portrait of an adult in a dark suit' : '검은 정장을 입은 가상 성인 사진'))
            : datePractice ? dateAlt[locale] ?? dateAlt.en
            : ((locale === 'es' ? "Chaqueta de traje clara con pantalones anchos oscuros" : locale === 'zh' ? "浅色西装外套搭配深色阔腿裤" : en ? 'Light blazer and dark wide-leg trousers' : '밝은 재킷과 검은 와이드 팬츠를 입은 출근 코디'))}
        />
        <div className="rating-demo__prompt p-3.5">
          <h2 id="rating-demo-question" className="font-headline text-xl font-extrabold leading-tight">{question}</h2>
          {answer === null ? (isAge ? (
            <div className="rating-demo__answers mt-3"><AgeVotePanel locale={locale} card={ageExample} color="#8be2d0" onVote={submitPracticeAnswer} showQuestion={false} /></div>
          ) : (
            <div className="rating-demo__answers mt-3 grid grid-cols-2 gap-2">
              {Object.entries(answerLabels).map(([value, label]) => (
                <button key={value} type="button" data-choice={value} onClick={() => submitPracticeAnswer(value)} className="rating-demo__choice">{label}</button>
              ))}
            </div>
          )) : (
            <p role="status" className="mt-3 rounded-lg bg-[#f0eee9] px-3 py-2 text-sm font-semibold">
              {answerMessage()}
            </p>
          )}
          <p aria-live="polite" className="mt-2 text-xs text-[#525650]">
            {referral ? sampleMessage(locale, sampleResult, answerLabels) : hasAnswer
              ? { es: 'Tu respuesta de prueba no se guarda.', zh: '体验答案不会保存。', en: 'Practice answers aren’t saved.', ko: '체험 답변은 저장되지 않아요.' }[locale]
              : { es: 'Sin iniciar sesión · No se guarda tu respuesta', zh: '无需登录 · 体验答案不会保存', en: 'No sign-in needed · Answers aren’t saved', ko: '로그인 없이 체험 · 답변은 저장되지 않아요' }[locale]}
          </p>
          {hasAnswer && <button type="button" onClick={() => onContinueRating?.(ratingType, referral?.sample)} disabled={sampleResult?.pending} className="rating-demo__continue mt-3 min-h-12 w-full rounded-xl px-3 py-1 text-sm font-extrabold text-white">
            {(locale === 'es' ? "Valorar otra foto · Iniciar sesión" : locale === 'zh' ? "登录后继续评价照片" : en ? 'Sign in to rate another photo' : '로그인하고 다음 사진 평가하기')}
          </button>}
          {hasAnswer && <PracticeShare locale={locale} question={question} ratingType={ratingType}
            topic={isAge ? 'age' : isProfile ? 'profile' : datePractice ? 'date' : interviewPractice ? 'interview' : 'outfit'} />}
          {hasAnswer && (!referral || sampleResult?.preview || sampleResult?.failed) && <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2">
          {ratingType === 'outfit' && onAskFriends && <button type="button" onClick={onAskFriends} className="min-h-11 px-2 text-xs font-semibold text-[#735c00] underline underline-offset-2">
            {{ ko: '내 코디에 대한 의견도 물어보기', en: 'Ask friends about my outfit', zh: '请朋友评价我的穿搭', es: 'Pedir opinión sobre mi atuendo' }[locale]}
          </button>}
          <button type="button" onClick={() => { submission.current++; setSampleResult(null); setAnswer(null); }} className="min-h-11 px-1 text-xs font-semibold text-[#525650] underline underline-offset-2">
            {(locale === 'es' ? "Intentarlo de nuevo" : locale === 'zh' ? "再试一次" : en ? 'Try again' : '다시 체험하기')}
          </button></div>}
        </div>
      </div>
    </section>
  );
}

function DemoPhoto({ photo, preview, alt, locale, width, height, closeCrop }) {
  const en = locale === 'en';
  const [loadState, setLoadState] = useState('loading');
  const [retry, setRetry] = useState(0);
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rating-demo__photo relative overflow-hidden" data-expanded={expanded} data-close-crop={closeCrop}>
      <img src={preview} width={width} height={height} alt={alt} />
      <img
        key={retry}
        src={retry ? `${photo}?retry=${retry}` : photo}
        width={width}
        height={height}
        alt=""
        className="rating-demo__full"
        data-ready={loadState === 'ready'}
        decoding="async"
        onLoad={() => setLoadState('ready')}
        onError={() => setLoadState('failed')}
      />
      <p className="absolute bottom-2 left-2 rounded-full bg-[#f9f7f2] px-2.5 py-1 text-[10px] font-bold text-[#735c00]">{(locale === 'es' ? "Ejemplo de IA" : locale === 'zh' ? "AI 示例" : en ? 'AI example' : 'AI 예시')}</p>
      {loadState !== 'failed' && (
        <button type="button" className="rating-demo__expand" onClick={() => setExpanded(open => !open)}>
          {expanded ? ((locale === 'es' ? "Volver a la valoración" : locale === 'zh' ? "返回评价" : en ? 'Back to rating' : '평가 화면으로')) : ((locale === 'es' ? "Ampliar foto" : locale === 'zh' ? "放大照片" : en ? 'Enlarge photo' : '사진 확대'))}
        </button>
      )}
      {loadState === 'failed' && (
        <button
          type="button"
          className="absolute bottom-2 right-2 min-h-11 rounded-lg bg-[#f9f7f2] px-3 text-xs font-semibold text-[#1b1c19] underline"
          onClick={() => {
            setLoadState('loading');
            setRetry(Date.now());
          }}
        >
          {(locale === 'es' ? "Volver a cargar foto nítida" : locale === 'zh' ? "重新加载清晰照片" : en ? 'Reload full photo' : '선명한 사진 다시 불러오기')}
        </button>
      )}
    </div>
  );
}
