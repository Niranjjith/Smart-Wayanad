// Pure functions: no network or database dependencies.
export const emergency = text => /\b(sos|emergency|landslide|flood|fire|accident|trapped|unconscious|bleeding|earthquake|tsunami)\b|മണ്ണിടിച്ചിൽ|വെള്ളപ്പൊക്കം|അപകടം|തീപ്പിടിത്തം|അടിയന്തര|സഹായിക്കൂ/iu.test(text);
export const malayalam = text => /[\u0d00-\u0d7f]/u.test(text);
export const emergencyReply = text => malayalam(text) ? 'അടിയന്തര അപകടമാണെങ്കിൽ 112 വിളിക്കുക. ആപ്പിലെ SOS ഉപയോഗിക്കുക. ഈ ചാറ്റ് രക്ഷാപ്രവർത്തകരെ അറിയിച്ചിട്ടില്ല. ഔദ്യോഗിക നിർദ്ദേശങ്ങൾ പാലിക്കുക.' : 'If there is immediate danger, call 112 and use the app SOS feature. This chat has not dispatched responders. Follow official emergency instructions.';
export const tokens = text => new Set(String(text).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []);
export function rank(query, docs) {
 const q=tokens(query); return docs.map(d=>({...d,score:[...tokens(d.text)].filter(t=>q.has(t)).length})).filter(d=>d.score>0).sort((a,b)=>b.score-a.score).slice(0,5);
}
export function validateAnswer(value, docs) {
 if (!value || typeof value.answer !== 'string' || !value.answer.trim() || value.answer.length>4000 || value.insufficient !== false || !Array.isArray(value.sources) || !value.sources.length || !value.sources.every(id=>docs.some(d=>d.id===id))) return null;
 return {answer:value.answer, sources:docs.filter(d=>value.sources.includes(d.id)).map(({id,label,updatedAt})=>({id,label,updatedAt}))};
}
export function assessAlert(a) {
 const urgent=emergency(String(a.message||'')) || ['emergency','landslide','flood','fire','medical','earthquake','tsunami'].includes(a.alertType) || ['high','critical'].includes(a.priority);
 const coords=a.location?.coordinates;
 const missing=[]; if(!Array.isArray(coords)||coords.length!==2||!coords.every(Number.isFinite)) missing.push('Location not confirmed');
 if(!a.message) missing.push('Incident description missing');
 return {priority:urgent?'urgent review':'review',missing,action:urgent?'Review immediately; verify incident and coordinate via authorized channels.':'Verify report and assign to the appropriate team.', disclaimer:'Advisory only; never delays SOS or changes incident status.'};
}
