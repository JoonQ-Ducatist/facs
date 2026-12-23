const COPY = {
  ko:{title:'사진 평가 결과',count:'유효 의견',community:'회원 평가',invite:'초대 응답',yes:'YES',no:'NO',age:'평균 예상 나이',years:'세',foot:'참여자의 주관적인 의견'},
  en:{title:'Photo feedback',count:'Valid responses',community:'Member ratings',invite:'Invite responses',yes:'YES',no:'NO',age:'Average perceived age',years:' years',foot:'Subjective opinions from participants'},
  zh:{title:'照片评价结果',count:'有效反馈',community:'会员评价',invite:'邀请反馈',yes:'是的',no:'不是',age:'平均预估年龄',years:'岁',foot:'参与者的主观意见'},
  es:{title:'Valoración de foto',count:'Respuestas válidas',community:'Valoraciones de miembros',invite:'Respuestas por invitación',yes:'SÍ',no:'NO',age:'Edad media estimada',years:' años',foot:'Opiniones subjetivas de participantes'},
};

export function validViralResult(data) {
  if(data?.available!==true||!['community','invite'].includes(data.source)||!Number.isSafeInteger(data.total)||data.total<5)return false;
  if(data.evaluation==='numeric_age')return data.source==='community'&&Number.isFinite(data.averageAge)&&data.averageAge>=18&&data.averageAge<=99;
  return data.evaluation==='binary'&&Number.isSafeInteger(data.yes)&&data.yes>=0&&data.yes<=data.total;
}

export function resultCardText(result,locale) {
  if(!validViralResult(result))return null;
  const t=COPY[locale]??COPY.en;
  const yes=Math.round(100*result.yes/result.total);
  return {
    ...t,...(result.comparison===true?{yes:'A',no:'B'}:{}),source:t[result.source],total:result.total.toLocaleString(locale),
    value:result.evaluation==='numeric_age'?`${result.averageAge.toFixed(1)}${t.years}`:`${yes}%`,
    secondary:result.evaluation==='numeric_age'?t.age:`${100-yes}%`,yesPercent:yes,
    date:new Intl.DateTimeFormat(locale,{year:'numeric',month:'short',day:'numeric',timeZone:'Asia/Seoul'}).format(new Date(result.checkedAt)),
  };
}

// Original, photo-free graphic. No handle, question text or personal image enters the export.
export function drawViralResult(canvas,result,locale){
  const text=resultCardText(result,locale);
  if(!text)throw Error('RESULT_UNAVAILABLE');
  canvas.width=1080;canvas.height=1350;
  const context=canvas.getContext('2d');
  if(!context)throw Error('RESULT_UNAVAILABLE');
  function rect(x,y,width,height,color){context.fillStyle=color;context.fillRect(x,y,width,height);}
  function draw(value,x,y,size,color='#1b1c19',weight=600,align='left'){
    context.font=`${weight} ${size}px system-ui, sans-serif`;context.fillStyle=color;context.textAlign=align;context.fillText(value,x,y,960);
  }
  rect(0,0,1080,1350,'#f9f7f2');rect(0,0,1080,18,'#a91e49');
  draw('FACt.Smack',72,125,60,'#a91e49',800);
  draw(text.title,72,260,65,'#1b1c19',800);
  draw(text.source,72,333,38,'#525650');
  rect(72,405,936,234,'#fff');
  draw(text.total,540,535,112,'#1b1c19',800,'center');draw(text.count,540,600,38,'#525650',600,'center');
  if(result.evaluation==='numeric_age'){
    draw(text.age,540,770,44,'#525650',600,'center');draw(text.value,540,906,112,'#a91e49',800,'center');
  }else{
    draw(`${text.yes} ${text.value}`,72,790,66,'#a91e49',800);
    draw(`${text.no} ${text.secondary}`,1008,790,66,'#155b58',800,'right');
    rect(72,850,936,34,'#155b58');rect(72,850,936*text.yesPercent/100,34,'#a91e49');
  }
  draw(text.foot,540,1065,35,'#525650',500,'center');
  draw(text.date,540,1122,31,'#525650',500,'center');
  rect(72,1177,936,2,'#d7d1c5');draw('factsmack.com',540,1267,48,'#735c00',800,'center');
}
