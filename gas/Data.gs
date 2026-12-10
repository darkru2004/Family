/** P01 — owner-only bounded spreadsheet operations. */
const FAMILY_MUTABLE = ['FAMILY','PREFERENCES','CALENDAR','PLACES','PLANS','PLAN_ITEMS','TRIPS','ACTIVITIES','REVIEWS','EXPENSES','PHOTOS','GROWTH','WISHLIST','RESEARCH'];
const FAMILY_STATUS = ['proposed','planned','confirmed','completed','deferred','canceled'];
function familyOwner_() {
  const expected = PropertiesService.getScriptProperties().getProperty('FAMILY_OWNER_EMAIL');
  const actual = Session.getActiveUser().getEmail();
  if (!expected || !actual || actual.trim().toLowerCase() !== expected.trim().toLowerCase()) throw new Error('Owner authentication required');
}
function familyHash_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(value), Utilities.Charset.UTF_8)
    .map(b => ('0'+((b+256)%256).toString(16)).slice(-2)).join('');
}
function familyTable_(ss, name, knownRevision) {
  if (!Object.prototype.hasOwnProperty.call(FAMILY_SCHEMA,name)) throw new Error('Unknown table');
  const headers = FAMILY_SCHEMA[name], sheet = ss.getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 1) throw new Error('Run setupFamily first');
  const rows = sheet.getRange(1,1,sheet.getLastRow(),headers.length).getDisplayValues();
  if (headers.some((h,i)=>h!==rows[0][i])) throw new Error('Invalid schema: '+name);
  const revision=familyHash_(rows);
  if(knownRevision===revision)return {revision,unchanged:true};
  const result = [], seen = new Set();
  rows.slice(1).forEach((row,i)=>{
    if (row.every(v=>v==='')) return;
    if (!row[0] || seen.has(row[0])) throw new Error('Missing or duplicate ID: '+name+' row '+(i+2));
    seen.add(row[0]);
    const record = Object.fromEntries(headers.map((h,j)=>[h,row[j]]));
    result.push({row:i+2,record,etag:familyHash_(row)});
  });
  return {sheet,headers,rows:result,revision};
}
function familyText_(v) {
  if (v===null || v===undefined) return '';
  if (!['string','number','boolean'].includes(typeof v) || (typeof v==='number'&&!Number.isFinite(v))) throw new Error('Invalid field value');
  const s=String(v);
  if (s.length>10000) throw new Error('Field too long');
  return s;
}
function familyValidate_(name, rec) {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(rec.id)) throw new Error('Invalid ID');
  for (const k of ['start_date','end_date','birth_date','record_date']) {
    if (!rec[k]) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec[k])) throw new Error('Invalid date: '+k);
    const d=new Date(rec[k]+'T00:00:00Z');
    if (isNaN(d.getTime())||d.toISOString().slice(0,10)!==rec[k]) throw new Error('Invalid date: '+k);
  }
  if (rec.start_date && rec.end_date && rec.end_date<rec.start_date) throw new Error('End before start');
  if (['PLANS','CALENDAR'].includes(name)&&!FAMILY_STATUS.includes(rec.status)) throw new Error('Invalid plan status');
  if (['PLANS','CALENDAR','TRIPS','RESEARCH','ACTIVITIES','GROWTH'].includes(name)&&!rec.title.trim()) throw new Error('Title required');
  if (name==='RESEARCH' && (!/^https?:\/\//i.test(rec.source_url)||!rec.checked_at||isNaN(Date.parse(rec.checked_at))||!['new','saved','dismissed'].includes(rec.status))) throw new Error('Research requires source, checked_at, valid status');
  if (name==='PLACES') {
    if (!rec.name.trim()) throw new Error('Place name required');
    if (!!rec.latitude!==!!rec.longitude) throw new Error('Both coordinates required');
    if(rec.latitude && (rec.latitude.trim()===''||rec.longitude.trim()===''||!Number.isFinite(Number(rec.latitude))||!Number.isFinite(Number(rec.longitude))||Math.abs(Number(rec.latitude))>90||Math.abs(Number(rec.longitude))>180)) throw new Error('Invalid coordinates');
  }
  if (name==='CALENDAR' && !rec.start_date) throw new Error('Calendar date required');
  if (name==='PLAN_ITEMS') {
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(rec.plan_id)||!Number.isSafeInteger(Number(rec.sequence))||Number(rec.sequence)<1) throw new Error('Invalid itinerary');
    for (const k of ['start_at','end_at']) if(rec[k]&&(!/^\d{4}-\d{2}-\d{2}T/.test(rec[k])||isNaN(Date.parse(rec[k])))) throw new Error('Invalid itinerary time');
    if(rec.start_at&&rec.end_at&&Date.parse(rec.end_at)<Date.parse(rec.start_at)) throw new Error('End before start');
  }
  if (name==='TRIPS' && !rec.start_date) throw new Error('Actual trip date required');
  if (name==='FAMILY' && !rec.name.trim()) throw new Error('Member name required');
  if (name==='GROWTH' && (!rec.record_date||!rec.member_id)) throw new Error('Growth date and member required');
  if (name==='REVIEWS') for(const k of ['rating','fatigue']) if(rec[k]!==''&&(!/^[1-5]$/.test(rec[k]))) throw new Error('Rating must be 1–5');
  if (name==='PHOTOS' && (!rec.trip_id||!rec.drive_file_id)) throw new Error('Photo requires trip and private file');
  if (name==='EXPENSES' && (rec.amount===''||!Number.isFinite(Number(rec.amount))||Number(rec.amount)<0)) throw new Error('Invalid expense');
}
function familyCell_(s) {
  // Plain-text columns plus apostrophe escaping prevent formula execution.
  return /^[=+\-@'\t\r\n]/.test(s) ? "'"+s : s;
}
/** One round trip for visible tables. Revisions hash actual sheet content, including direct connector edits. */
function familySnapshot(request) {
  familyOwner_();
  const names=request && request.tables;
  if (!Array.isArray(names)||!names.length||names.length>8||new Set(names).size!==names.length||names.some(n=>!FAMILY_MUTABLE.includes(n))) throw new Error('Invalid snapshot tables');
  const known=request.known||{}, ss=familySpreadsheet_(), result={};
  for(const name of names){
    const t=familyTable_(ss,name,known[name]);
    result[name]=t.unchanged ? {revision:t.revision,unchanged:true} :
      {revision:t.revision,rows:t.rows.map(r=>({data:r.record,etag:r.etag}))};
  }
  return {tables:result,serverTime:new Date().toISOString()};
}
/** Create/update only; deletion/backup policy belongs to later milestone.
 * Client-generated IDs make creates idempotent; exact-content replays succeed.
 * Expected etag detects direct sheet edits even without version bump.
 * Sheet connector edits are not covered by GAS lock: concurrent direct edits are unsupported.
 */
function familySave(request) {
  familyOwner_();
  if (!request||!FAMILY_MUTABLE.includes(request.table)||!request.data||typeof request.data!=='object'||Array.isArray(request.data)) throw new Error('Invalid write');
  const name=request.table, lock=LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss=familySpreadsheet_(), t=familyTable_(ss,name), id=familyText_(request.data.id);
    const current=t.rows.find(r=>r.record.id===id);
    const reserved=['created_at','updated_at','version'];
    if(Object.keys(request.data).some(k=>!t.headers.includes(k)||reserved.includes(k))) throw new Error('Invalid write fields');
    const rec=Object.fromEntries(t.headers.map(h=>[h,current?current.record[h]:'']));
    for(const k of Object.keys(request.data)) rec[k]=familyText_(request.data[k]);
    familyValidate_(name,rec);
    if(name==='PLAN_ITEMS'){
      if(!familyTable_(ss,'PLANS').rows.some(r=>r.record.id===rec.plan_id)) throw new Error('Plan not found');
      if(rec.place_id&&!familyTable_(ss,'PLACES').rows.some(r=>r.record.id===rec.place_id)) throw new Error('Place not found');
    }
    familyRelations_(ss,name,rec);
    if(current && t.headers.filter(h=>!reserved.includes(h)).every(h=>rec[h]===current.record[h])) return {ok:true,replayed:true,data:current.record,etag:current.etag};
    if((current && request.expectedEtag!==current.etag)||(!current && request.expectedEtag)) return {ok:false,conflict:true,current:current?{data:current.record,etag:current.etag}:null};
    if(current && (!Number.isSafeInteger(Number(current.record.version))||Number(current.record.version)<1)) throw new Error('Invalid current version');
    const now=new Date().toISOString();
    rec.created_at=current?current.record.created_at:now; rec.updated_at=now; rec.version=String(current?Number(current.record.version)+1:1);
    const row=t.headers.map(h=>rec[h]), index=current?current.row:t.sheet.getLastRow()+1;
    if(index>t.sheet.getMaxRows()) t.sheet.insertRowsAfter(t.sheet.getMaxRows(),1);
    t.sheet.getRange(index,1,1,row.length).setNumberFormat('@').setValues([row.map(familyCell_)]);
    SpreadsheetApp.flush();
    const actual=t.sheet.getRange(index,1,1,row.length).getDisplayValues()[0];
    if(actual.some((v,i)=>v!==row[i])) throw new Error('Write readback differs');
    return {ok:true,data:rec,etag:familyHash_(actual)};
  } finally {lock.releaseLock();}
}

function familyRelations_(ss,name,rec){
  const exists=(table,id)=>familyTable_(ss,table).rows.some(r=>r.record.id===id);
  if(name==='TRIPS'&&rec.plan_id&&!exists('PLANS',rec.plan_id))throw new Error('Plan not found');
  if(['ACTIVITIES','REVIEWS','EXPENSES','PHOTOS'].includes(name)&&(!rec.trip_id||!exists('TRIPS',rec.trip_id)))throw new Error('Trip not found');
  if(['REVIEWS','GROWTH','PREFERENCES'].includes(name)&&(!rec.member_id||!exists('FAMILY',rec.member_id)))throw new Error('Member not found');
  if(name==='ACTIVITIES'&&rec.place_id&&!exists('PLACES',rec.place_id))throw new Error('Place not found');
  if(name==='PHOTOS'){
    if(rec.activity_id&&!familyTable_(ss,'ACTIVITIES').rows.some(r=>r.record.id===rec.activity_id&&r.record.trip_id===rec.trip_id))throw new Error('Activity not in trip');
    familyPrivatePhoto_(rec.drive_file_id);
  }
}
