import { setAnalyticsAudience } from '../../services/analyticsAudience.js';
import { trackGa4Event } from '../../services/ga4.js';
import { rememberViralReferral } from './viralReferral.js';
import LanguageSelect from '../../components/ui/LanguageSelect.jsx';
import { localeHome, localeTag, localeUrl } from '../../services/locale.js';
import { useEffect, useState } from 'react';
import { localizeExampleQuestion } from '../../services/exampleQuestion.js';
import { binaryLabels } from '../growth/comparison.js';
import { externalRequest } from './feedbackClient.js';
import { entryUrl, invitationLocale } from './entryIntent.js';

const button = {
  minHeight: 44, padding: '10px 14px', border: '1px solid #c5a059',
  borderRadius: 10, background: 'white', color: '#735c00',
};

export default function GuestFeedback() {
  const token = location.hash.slice(1);
  const [selectedLocale, setSelectedLocale] = useState(null);
  const [photo, setPhoto] = useState(null);
  const locale = selectedLocale ?? invitationLocale(location.search, photo?.question);
  const ko = locale === 'ko';
  const home = localeHome(locale);
  useEffect(() => { document.documentElement.lang = localeTag(locale); }, [locale]);
  const [age, setAge] = useState(false);
  const [reported, setReported] = useState(false);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [analyticsEligible, setAnalyticsEligible] = useState(false);

  useEffect(() => {
    let alive = true;
    let objectUrl;
    setLoading(true);
    setAnalyticsEligible(false);
    setAnalyticsAudience({ready:false});
    setError('');
    setPhoto(null);
    setUrl('');
    setDone('');
    setAge(false);
    setReported(false);

    async function load() {
      try {
        const invitation = await externalRequest(token, 'open');
        if (!alive) return;
        setAnalyticsEligible(invitation.analyticsEligible === true);
        setAnalyticsAudience({ready:invitation.analyticsEligible === true,profile:invitation.internalBrowser?{role:'admin'}:null});
        if (invitation.analyticsEligible) trackGa4Event('invite_opened',{locale: invitationLocale(location.search, invitation.question)});
        if (invitation.alreadySubmitted) {
          if (alive) {
            setPhoto(invitation);
            setDone('duplicate');
          }
          return;
        }
        if (!alive) return;
        setPhoto(invitation);
        const blob = await externalRequest(token, 'image');
        if (!alive) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch (failure) {
        if (alive) setError(failure.message === 'LIMIT' ? 'limit' : 'load');
      } finally {
        if (alive) setLoading(false);
      }
    }

    void load();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, attempt]);

  function switchLocale(next) {
    setSelectedLocale(next);
    history.replaceState(null, '', localeUrl(next));
  }

  async function vote(choice) {
    if (busy || done || !age) return;
    setBusy(true);
    setError('');
    try {
      const response = await externalRequest(token, 'vote', { choice, ageConfirmed: age });
      setAnalyticsEligible(response.analyticsEligible === true);
      setAnalyticsAudience({ready:response.analyticsEligible === true,profile:response.internalBrowser?{role:'admin'}:null});
      if(response.analyticsEligible){trackGa4Event('invite_response_saved',{locale});rememberViralReferral(response.referralClaim);}
      setDone('saved');
    } catch (failure) {
      if (failure.message === 'ALREADY_VOTED') setDone('duplicate');
      else setError(failure.message === 'LIMIT' ? 'limit' : 'save');
    } finally {
      setBusy(false);
    }
  }

  async function report() {
    setBusy(true);
    setError('');
    try {
      await externalRequest(token, 'report', { reason: 'privacy' });
      setReported(true);
    } catch {
      setError('report');
    } finally {
      setBusy(false);
    }
  }

  const canVote = age && !busy;
  const [yes, no] = ko ? ['예', '아니요'] : locale === 'en' ? ['Yes', 'No'] : binaryLabels(null, locale);
  const labels = { yes, no };
  const messages = locale === 'es' ? {load:'La invitación ha terminado o no está disponible.',limit:'Demasiadas solicitudes. Inténtalo más tarde.',save:'No se pudo guardar tu opinión. Vuelve a elegir.',report:'No se pudo enviar el reporte.'} : locale === 'zh' ? {
    load: '邀请已结束或暂时无法打开。',
    limit: '请求过多，请稍后重试。',
    save: '未能保存反馈，请重新选择。',
    report: '未能发送举报。',
  } : ko ? {
    load: '초대가 종료되었거나 지금 열 수 없어요.',
    limit: '요청이 많아 잠시 쉬고 있어요. 나중에 다시 시도해 주세요.',
    save: '의견을 저장하지 못했어요. 답을 다시 눌러 주세요.',
    report: '신고를 보내지 못했어요.',
  } : {
    load: 'This invitation has ended or is unavailable.',
    limit: 'This invitation is temporarily at its request limit. Please try again later.',
    save: 'Your opinion could not be saved. Tap YES or NO to try again.',
    report: 'Could not send report.',
  };

  return (
    <main style={{ maxWidth: 560, margin: 'auto', padding: 20, color: '#1b1c19', background: '#f9f7f2', minHeight: '100dvh' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <a href={home}>FACt.Smack</a>
        <LanguageSelect locale={locale} onChange={switchLocale} className="header-language-toggle" />
      </header>

      <h1>{(locale === 'es' ? "Dar una valoración a la foto por invitación" : locale === 'zh' ? "为受邀照片提供反馈" : ko ? '초대받은 사진에 의견 남기기' : 'Give feedback on an invited photo')}</h1>
      {!done && <p>{(locale === 'es' ? `Selecciona " ${labels.yes} " o " ${labels.no} ", sin necesidad de registrarse.` : locale === 'zh' ? `选“${labels.yes}”或“${labels.no}”，无需注册。` : ko ? '가입 없이 한 번 의견을 남길 수 있어요.' : 'Pick YES or NO. No account needed.')}</p>}
      {loading && <p role="status">{(locale === 'es' ? "Cargando foto por invitación..." : locale === 'zh' ? "正在加载受邀照片…" : ko ? '사진을 불러오고 있어요…' : 'Loading the invited photo…')}</p>}

      {url && photo && !loading && !done && (
        <>
          <h2 lang={localeTag(locale)}>{localizeExampleQuestion(photo.question, locale)}</h2>
          <img src={url} alt={(locale === 'es' ? "Foto compartida por el autor" : locale === 'zh' ? "发布者分享的照片" : ko ? '작성자가 초대한 사진' : 'Photo shared by its author')}
            style={{ display: 'block', width: '100%', maxHeight: 'min(46svh, 380px)', objectFit: 'contain' }} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 8 }}>
            <input type="checkbox" checked={age} aria-describedby={!age ? 'invite-age-help' : undefined} onChange={event => setAge(event.target.checked)} />
            {(locale === 'es' ? "Tengo 14 años o más." : locale === 'zh' ? "我已年满 14 周岁。" : ko ? '만 14세 이상입니다.' : 'I am 14 years of age or older.')}
          </label>
          {!age && <p id="invite-age-help" style={{ margin: '0 0 8px', color: '#525650' }}>
            {(locale === 'es' ? "Confirma tu edad para elegir una respuesta." : locale === 'zh' ? "确认年龄后即可选择答案。" : ko ? '연령을 확인하면 답을 고를 수 있어요.' : 'Confirm your age to choose an answer.')}
          </p>}
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            {Object.entries(labels).map(([choice, label]) => (
              <button type="button" key={choice} disabled={!canVote} onClick={() => vote(choice)}
                style={{ ...button, flex: 1, borderColor: canVote ? '#a91e49' : '#b2ada4', background: canVote ? '#a91e49' : '#ede9e1', color: canVote ? 'white' : '#525650' }}>
                {label}
              </button>
            ))}
          </div>
          {busy && !error && <p role="status">{(locale === 'es' ? "Procesando..." : locale === 'zh' ? "正在处理…" : ko ? '처리 중…' : 'Working…')}</p>}
        </>
      )}

      {done && (
        <>
          <h2 role="status">
            {done === 'duplicate'
              ? ((locale === 'es' ? "Este navegador ya ha enviado una valoración." : locale === 'zh' ? "此浏览器已提交过反馈。" : ko ? '이 브라우저에서는 이미 의견을 보냈어요.' : 'This browser has already submitted feedback.'))
              : ((locale === 'es' ? "Valoración guardada, ¡gracias!" : locale === 'zh' ? "反馈已保存，谢谢！" : ko ? '의견을 저장했어요. 고마워요!' : 'Your feedback is saved. Thank you!'))}
          </h2>
          <p>{{ko:'나도 사진 한 장으로 친구들에게 의견을 받을 수 있어요.',en:'You can get feedback on one of your own photos, too.',zh:'你也可以用一张自己的照片收集意见。',es:'Tú también puedes recibir opiniones sobre una de tus fotos.'}[locale]}</p>
          <div style={{display:'grid',gap:8}}>
            <a style={{...button,display:'block',textAlign:'center',background:'#a91e49',color:'white',fontWeight:700}} href={entryUrl('upload',locale)} onClick={()=>{if(analyticsEligible)trackGa4Event('invite_own_photo_clicked',{locale});}}>{{ko:'나도 사진 평가받기',en:'Get feedback on my photo',zh:'我也想收到照片评价',es:'Recibir opiniones sobre mi foto'}[locale]}</a>
            <a style={{...button,display:'block',textAlign:'center'}} href={entryUrl('rate',locale)} onClick={()=>{if(analyticsEligible)trackGa4Event('invite_other_ratings_clicked',{locale});}}>{{ko:'다른 사진도 평가하기',en:'Rate other photos',zh:'评价其他照片',es:'Valorar otras fotos'}[locale]}</a>
          </div>
        </>
      )}

      {error && (
        <div role="alert">
          <p>{messages[error]}</p>
          {!url && !loading && !done && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <button type="button" style={button} onClick={() => setAttempt(value => value + 1)}>
                {(locale === 'es' ? "Volver a cargar" : locale === 'zh' ? "重新加载" : ko ? '사진 다시 불러오기' : 'Try loading again')}
              </button>
              <a style={button} href={home}>{(locale === 'es' ? "Probar a valorar otro atuendo" : locale === 'zh' ? "试评另一套穿搭" : ko ? '다른 코디 평가 체험하기' : 'Try rating another outfit')}</a>
            </div>
          )}
        </div>
      )}

      <footer style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 20, fontSize: 12 }}>
        <a href={`${home}?policy=privacy`}>{(locale === 'es' ? "Declaración de privacidad" : locale === 'zh' ? "隐私声明" : ko ? '개인정보 안내' : 'Privacy notice')}</a>
        <a href={`${home}?policy=safety`}>{(locale === 'es' ? "Seguridad" : locale === 'zh' ? "安全" : ko ? '안전 안내' : 'Safety')}</a>
        {photo && (
          <button type="button" disabled={busy || reported} onClick={report}
            style={{ minHeight: 44, textDecoration: 'underline' }}>
            {reported ? ((locale === 'es' ? "Reporte recibido" : locale === 'zh' ? "已收到举报" : ko ? '신고 접수됨' : 'Report received')) : ((locale === 'es' ? "Reportar foto" : locale === 'zh' ? "举报照片" : ko ? '사진 신고' : 'Report photo'))}
          </button>
        )}
      </footer>
    </main>
  );
}
