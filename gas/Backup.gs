/** P12: metadata backup to private Drive, restore into a NEW private sheet only. */
const FAMILY_BACKUP_LIMIT=4*1024*1024;
function familyBackupFolder_(){
 const props=PropertiesService.getScriptProperties(),key=props.getProperty('FAMILY_BACKUP_FOLDER_ID');
 let f;
 if(key)f=DriveApp.getFolderById(key);
 else{f=DriveApp.getRootFolder().createFolder('FAMILY Private Backups');familyPrivateAccess_(f);props.setProperty('FAMILY_BACKUP_FOLDER_ID',f.getId());}
 familyPrivateAccess_(f);
 const p=f.getParents();
 if(f.isTrashed()||!p.hasNext()||p.next().getId()!==DriveApp.getRootFolder().getId()||p.hasNext())throw new Error('Backup folder must be private My Drive root folder');
 return f;
}
function familyBackupValidate_(b){
 if(!b||b.format!=='family-metadata-v1'||!b.tables||typeof b.tables!=='object'||Array.isArray(b.tables))throw new Error('Unsupported backup');
 const names=Object.keys(FAMILY_SCHEMA);
 if(Object.keys(b.tables).length!==names.length||names.some(n=>!Object.prototype.hasOwnProperty.call(b.tables,n)))throw new Error('Backup tables differ');
 let count=0;
 for(const name of names){
   const h=FAMILY_SCHEMA[name],rows=b.tables[name];
   if(!Array.isArray(rows)||!rows.length||!Array.isArray(rows[0])||rows[0].length!==h.length||h.some((v,i)=>v!==rows[0][i]))throw new Error('Invalid backup schema: '+name);
   const seen=new Set();
   for(const r of rows.slice(1)){
     if(!Array.isArray(r)||r.length!==h.length||r.some(v=>typeof v!=='string'||v.length>50000))throw new Error('Invalid backup cells');
     if(r.every(v=>v===''))continue;
     if(!r[0]||seen.has(r[0]))throw new Error('Duplicate or missing backup ID: '+name);
     seen.add(r[0]);count++;
   }
 }
 return {tables:names.length,rows:count,photos:b.tables.PHOTOS.slice(1).filter(r=>r[0]).length};
}
function familyBackupCreate(){
 familyOwner_();const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const ss=familySpreadsheet_();familyPrivateAccess_(DriveApp.getFileById(ss.getId()));
  const collect=()=>Object.fromEntries(Object.entries(FAMILY_SCHEMA).map(([name,h])=>{
   const sh=ss.getSheetByName(name);if(!sh||sh.getLastRow()<1)throw new Error('Missing table '+name);
   return [name,sh.getRange(1,1,sh.getLastRow(),h.length).getDisplayValues()];
  }));
  const tables=collect(),b={format:'family-metadata-v1',created_at:new Date().toISOString(),tables};
  const summary=familyBackupValidate_(b);
  if(familyHash_(tables)!==familyHash_(collect()))throw new Error('Data changed while backing up; retry');
  const payload=JSON.stringify(b),blob=Utilities.newBlob(payload,'application/json','family-'+b.created_at.replace(/[:.]/g,'-')+'.json');
  if(blob.getBytes().length>FAMILY_BACKUP_LIMIT)throw new Error('Backup exceeds 4 MiB; contact maintainer for split export');
  const file=familyBackupFolder_().createFile(blob);familyPrivateAccess_(file);
  return {id:file.getId(),name:file.getName(),url:file.getUrl(),...summary};
 }finally{lock.releaseLock();}
}
function familyBackupList(){
 familyOwner_();const p=PropertiesService.getScriptProperties().getProperty('FAMILY_BACKUP_FOLDER_ID');if(!p)return [];
 const files=familyBackupFolder_().getFiles(),out=[];
 while(files.hasNext()){
  const f=files.next();if(f.isTrashed()||!/^family-.*\.json$/.test(f.getName()))continue;
  familyPrivateAccess_(f);out.push({id:f.getId(),name:f.getName(),date:f.getDateCreated().toISOString(),size:f.getSize(),url:f.getUrl()});
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50);
}
function familyReadBackup_(id){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{8,200}$/.test(id))throw new Error('Invalid backup ID');
 const folder=familyBackupFolder_(),f=DriveApp.getFileById(id);familyPrivateAccess_(f);
 const p=f.getParents();if(!p.hasNext()||p.next().getId()!==folder.getId()||p.hasNext()||f.isTrashed()||!/^family-.*\.json$/.test(f.getName())||f.getSize()>FAMILY_BACKUP_LIMIT)throw new Error('Invalid backup file');
 const b=JSON.parse(f.getBlob().getDataAsString('UTF-8'));const summary=familyBackupValidate_(b);
 return {b,summary,digest:familyHash_(b)};
}
function familyBackupInspect(req){
 familyOwner_();const x=familyReadBackup_(req&&req.id);
 return {...x.summary,digest:x.digest,created_at:x.b.created_at};
}
function familyBackupRestoreCopy(req){
 familyOwner_();if(!req||req.confirm!=='CREATE_PRIVATE_COPY')throw new Error('Explicit copy confirmation required');
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const x=familyReadBackup_(req.id);if(x.digest!==req.digest)throw new Error('Backup changed; inspect again');
  const ss=SpreadsheetApp.create('FAMILY RESTORE '+new Date().toISOString());
  familyPrivateAccess_(DriveApp.getFileById(ss.getId()));
  const initial=ss.getSheets()[0];
  for(const [name,rows] of Object.entries(x.b.tables)){
   const sh=ss.insertSheet(name),cols=FAMILY_SCHEMA[name].length;
   if(sh.getMaxRows()<rows.length)sh.insertRowsAfter(sh.getMaxRows(),rows.length-sh.getMaxRows());
   if(sh.getMaxColumns()<cols)sh.insertColumnsAfter(sh.getMaxColumns(),cols-sh.getMaxColumns());
   sh.getRange(1,1,rows.length,cols).setNumberFormat('@').setValues(rows.map(r=>r.map(familyCell_)));sh.setFrozenRows(1);
  }
  ss.deleteSheet(initial);SpreadsheetApp.flush();
  for(const [name,rows] of Object.entries(x.b.tables)){
   const v=ss.getSheetByName(name).getRange(1,1,rows.length,rows[0].length).getDisplayValues();
   if(familyHash_(v)!==familyHash_(rows))throw new Error('Copy readback differs; production unchanged');
  }
  return {ok:true,url:ss.getUrl(),...x.summary};
 }finally{lock.releaseLock();}
}
/** List orphan originals only; never delete automatically. */
function familyOrphanPhotos(){
 familyOwner_();const known=new Set(familyTable_(familySpreadsheet_(),'PHOTOS').rows.map(r=>r.record.drive_file_id));
 const files=familyPhotoFolder_().getFiles(),out=[];
 while(files.hasNext()&&out.length<100){const f=files.next();if(!known.has(f.getId())&&!f.isTrashed()){familyPrivateAccess_(f);out.push({name:f.getName(),url:f.getUrl()});}}
 return out;
}
