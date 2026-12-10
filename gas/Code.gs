/** FAMILY P01 — initial schema; no public data endpoints. */
const FAMILY_SCHEMA = {
  SETTINGS: ['key','value','updated_at'],
  FAMILY: ['id','name','role','birth_date','notes','created_at','updated_at','version'],
  PREFERENCES: ['id','member_id','category','value','notes','created_at','updated_at','version'],
  CALENDAR: ['id','title','start_date','end_date','status','notes','created_at','updated_at','version'],
  PLACES: ['id','name','address','latitude','longitude','source_url','checked_at','notes','created_at','updated_at','version'],
  PLANS: ['id','title','start_date','end_date','status','notes','created_at','updated_at','version'],
  PLAN_ITEMS: ['id','plan_id','place_id','sequence','start_at','end_at','notes','created_at','updated_at','version'],
  TRIPS: ['id','plan_id','title','start_date','end_date','notes','created_at','updated_at','version'],
  ACTIVITIES: ['id','trip_id','place_id','title','notes','created_at','updated_at','version'],
  REVIEWS: ['id','trip_id','member_id','rating','fatigue','notes','created_at','updated_at','version'],
  EXPENSES: ['id','trip_id','category','amount','currency','notes','created_at','updated_at','version'],
  PHOTOS: ['id','trip_id','activity_id','drive_file_id','taken_at','caption','created_at','updated_at','version'],
  GROWTH: ['id','member_id','record_date','category','title','notes','created_at','updated_at','version'],
  WISHLIST: ['id','place_id','title','status','notes','created_at','updated_at','version'],
  RESEARCH: ['id','title','category','place_id','summary','source_url','checked_at','status','created_at','updated_at','version'],
  JOBS: ['id','type','status','request','result','created_at','updated_at','version'],
  AUDIT_LOG: ['id','actor','action','entity','entity_id','created_at']
};

function familySpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('FAMILY_SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  throw new Error('Set FAMILY_SHEET_ID in Script Properties.');
}

/** Run manually as owner. Existing data is never cleared or overwritten. */
function setupFamily() {
  familyOwner_();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = familySpreadsheet_();
    const entries = Object.entries(FAMILY_SCHEMA);
    // Validate every existing nonempty tab before creating or changing anything.
    for (const [name, headers] of entries) {
      const sheet = ss.getSheetByName(name);
      if (!sheet || sheet.getLastRow() === 0) continue;
      const actual = sheet.getRange(1,1,1,headers.length).getDisplayValues()[0];
      if (headers.some((h,i) => h !== actual[i]) || sheet.getLastColumn() > headers.length) {
        throw new Error('Existing schema differs: ' + name);
      }
    }
    for (const [name, headers] of entries) {
      const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
      if (sheet.getLastRow() === 0) {
        if (sheet.getMaxColumns() < headers.length) {
          sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
        }
        sheet.getRange(1,1,1,headers.length).setValues([headers]);
        sheet.getRange(2,1,sheet.getMaxRows()-1,headers.length).setNumberFormat('@');
        sheet.setFrozenRows(1);
      }
    }
    SpreadsheetApp.flush();
    console.log('FAMILY schema initialized: ' + entries.length + ' tabs');
    return {ok:true, tabs:entries.length};
  } finally {
    lock.releaseLock();
  }
}

/** No data exposed. Actual authenticated UI is a later milestone. */
function doGet() {
  familyOwner_();
  const tpl=HtmlService.createTemplateFromFile('Index');
  const props=PropertiesService.getScriptProperties();
  tpl.cacheScope=familyHash_([props.getProperty('FAMILY_OWNER_EMAIL'),props.getProperty('FAMILY_SHEET_ID'),'cache-v2']);
  return tpl.evaluate().setTitle('FAMILY').addMetaTag('viewport','width=device-width,initial-scale=1');
}
