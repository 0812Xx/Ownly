  /* =========================================================
     3. 《Tomodachi Life》性格診斷邏輯
  ========================================================= */
  const PERSONALITY_QUADRANTS = [
    { id:'considerate', name:'體貼型', en:'Considerate', types:[
      ['甜心','溫柔體貼，總會先留意別人的感受。'],['打氣者','樂觀鼓舞人心，喜歡替朋友加油。'],['好夥伴','可靠親切，是大家想一起相處的人。'],['夢想家','溫和浪漫，腦海常有柔軟的想像。']]},
    { id:'outgoing', name:'外向型', en:'Outgoing', types:[
      ['魅力者','自然吸引目光，聊天時很有感染力。'],['行動派','想到就做，精力與執行力都很強。'],['歡樂製造者','喜歡熱鬧，總能把氣氛炒熱。'],['活力引擎','節奏明快，走到哪裏都充滿能量。']]},
    { id:'reserved', name:'沉靜型', en:'Reserved', types:[
      ['策略家','冷靜分析，喜歡先想清楚再行動。'],['完美主義者','細心認真，對細節有自己的要求。'],['觀察者','安靜留意身邊變化，洞察力敏銳。'],['思考者','喜歡獨處沉思，想法深入而穩定。']]},
    { id:'ambitious', name:'進取型', en:'Ambitious', types:[
      ['成就者','目標清晰，享受一步步完成事情。'],['遠見者','眼光長遠，常想到別人未想到的方向。'],['特立獨行者','有主見，不太跟隨別人的步伐。'],['開拓者','敢於嘗試新事物，喜歡走自己的路。']]}
  ];
  function classifyPersonality(traits = {}) {
    const speed = Number(traits.speed ?? 4), speech = Number(traits.speech ?? 4);
    const express = Number(traits.express ?? 4), logic = Number(traits.logic ?? 4), social = Number(traits.social ?? 4);
    const outgoingScore = social * 1.35 + express * 1.15 + speed * 0.45;
    const considerateScore = (9 - speech) * 1.25 + social * 0.75 + (9 - speed) * 0.25;
    const ambitiousScore = speed * 0.9 + logic * 0.65 + speech * 0.75;
    let quadrant;
    if (outgoingScore >= 12.5 && ambitiousScore >= 10) quadrant = PERSONALITY_QUADRANTS[1];
    else if (outgoingScore < 10.5 && ambitiousScore < 10) quadrant = PERSONALITY_QUADRANTS[2];
    else if (ambitiousScore >= considerateScore + 1.5) quadrant = PERSONALITY_QUADRANTS[3];
    else quadrant = PERSONALITY_QUADRANTS[0];
    let index = 0;
    if (quadrant.id === 'considerate') index = logic >= 6 ? 3 : express >= 6 ? 1 : social >= 6 ? 2 : 0;
    if (quadrant.id === 'outgoing') index = speed >= 7 && express >= 6 ? 3 : social >= 7 && express >= 6 ? 2 : speed >= 6 ? 1 : 0;
    if (quadrant.id === 'reserved') index = logic >= 7 ? 0 : speech >= 6 ? 1 : social <= 2 ? 2 : 3;
    if (quadrant.id === 'ambitious') index = logic >= 7 ? 1 : social <= 3 && speech >= 6 ? 2 : speed >= 7 ? 3 : 0;
    const [type, desc] = quadrant.types[index];
    return { type, desc, quadrant: quadrant.id, quadrantName: quadrant.name,
      speedFactor: Math.max(0.68, Math.min(1.42, 0.72 + speed * 0.085)),
      socialFreq: Math.max(0.55, Math.min(1.55, 0.58 + social * 0.11 + express * 0.035)),
      traits: { speed, speech, express, logic, social } };
  }
  function calculatePersonality() {
    const personality = classifyPersonality({
      speed: Number(document.getElementById('traitSpeed').value),
      speech: Number(document.getElementById('traitSpeech').value),
      express: Number(document.getElementById('traitExpress').value),
      logic: Number(document.getElementById('traitLogic').value),
      social: Number(document.getElementById('traitSocial').value)
    });
    const typeNameEl = document.getElementById('personalityTypeName');
    const typeDescEl = document.getElementById('personalityTypeDesc');
    if (typeNameEl) typeNameEl.textContent = personality.type;
    if (typeDescEl) typeDescEl.textContent = personality.desc;
    return personality;
  }

  document.querySelectorAll('.trait-slider').forEach(slider => {
    slider.addEventListener('input', () => {
      if (editingResidentId) editorPersonalityDirty = true;
      calculatePersonality();
    });
  });

