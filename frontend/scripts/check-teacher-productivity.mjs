const base=(process.env.TEACHER_PRODUCTIVITY_API_URL||'https://assignments-hub-api.onrender.com/api/v1').replace(/\/$/,'');
const deadline=Date.now()+480000;
let ready=false;
while(Date.now()<deadline){try{const r=await fetch(base+'/teacher/productivity/capabilities',{signal:AbortSignal.timeout(15000)});if(r.ok){const value=await r.json();if(value.teacherTimetableEditorVersion>=2&&value.fillableTeacherEvidenceVersion>=1&&value.teacherPaymentRecoveryVersion>=1&&value.teacherDownloadsOnlyPaywall===true&&value.independentTeacherRegistrationVersion>=1&&value.teacherProductivityVersion>=2&&value.pdfPaywall===true&&value.runtimeCompatible===true){ready=true;break;}}}catch{}await new Promise(r=>setTimeout(r,8000));}
if(!ready)throw Error('Teacher workspace backend/migration or supported Node runtime is not ready. Frontend publishing stopped.');
console.log('PASS: editable teacher document schema and PDF paywall capabilities.');
