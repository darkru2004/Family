/** P08 — owner-only photo originals. No public URLs or sharing changes. */
function familyPrivateAccess_(item) {
  const email=PropertiesService.getScriptProperties().getProperty('FAMILY_OWNER_EMAIL').trim().toLowerCase();
  const owner=item.getOwner();
  if(!owner||owner.getEmail().toLowerCase()!==email||item.getSharingAccess()!==DriveApp.Access.PRIVATE||
    item.getEditors().concat(item.getViewers()).some(u=>u.getEmail().toLowerCase()!==email))throw new Error('Photo storage must remain owner-only');
}
function familyPhotoFolder_(){
  const key=PropertiesService.getScriptProperties().getProperty('FAMILY_PHOTO_FOLDER_ID');
  if(!key)throw new Error('Initialize private photo folder first');
  const folder=DriveApp.getFolderById(key);familyPrivateAccess_(folder);
  const parents=folder.getParents();
  if(!parents.hasNext()||parents.next().getId()!==DriveApp.getRootFolder().getId()||parents.hasNext())throw new Error('Photo folder must be directly under My Drive');
  if(folder.isTrashed())throw new Error('Photo folder is trashed');
  return folder;
}
function setupFamilyPhotoFolder(){
  familyOwner_();const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const p=PropertiesService.getScriptProperties();
    if(!p.getProperty('FAMILY_PHOTO_FOLDER_ID')){
      const f=DriveApp.getRootFolder().createFolder('FAMILY Private Photos');familyPrivateAccess_(f);
      p.setProperty('FAMILY_PHOTO_FOLDER_ID',f.getId());
    }
    familyPhotoFolder_();return {ok:true};
  }finally{lock.releaseLock();}
}
function familyPrivatePhoto_(id){
  const folder=familyPhotoFolder_(),file=DriveApp.getFileById(id);familyPrivateAccess_(file);
  const parents=file.getParents();let found=false;
  while(parents.hasNext()){if(parents.next().getId()===folder.getId())found=true;}
  if(!found||file.isTrashed()||!['image/jpeg','image/png'].includes(file.getMimeType()))throw new Error('Photo must be JPEG/PNG in private folder');
  return file;
}
function familyPhotoBytes_(base64,mime){
  if(typeof base64!=='string'||base64.length>11184812||!['image/jpeg','image/png'].includes(mime)||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw new Error('Invalid photo or exceeds 8 MiB');
  const b=Utilities.base64Decode(base64),u=b.map(x=>(x+256)%256);
  const sig=mime==='image/jpeg'?[255,216,255]:[137,80,78,71,13,10,26,10];
  if(b.length>8*1024*1024||!sig.every((v,i)=>u[i]===v))throw new Error('Invalid photo signature or size');
  return b;
}
function familyUploadPhoto(req){
  familyOwner_();
  if(!req||!/^[A-Za-z0-9_-]{8,128}$/.test(req.id)||!req.trip_id)throw new Error('Invalid upload');
  const b=familyPhotoBytes_(req.base64,req.mime),lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const ss=familySpreadsheet_();
    if(!familyTable_(ss,'TRIPS').rows.some(r=>r.record.id===req.trip_id))throw new Error('Trip not found');
    const folder=familyPhotoFolder_(),name=req.id+(req.mime==='image/jpeg'?'.jpg':'.png'),files=folder.getFilesByName(name);
    if(files.hasNext()){
      const f=files.next();if(files.hasNext())throw new Error('Duplicate photo file');
      familyPrivatePhoto_(f.getId());
      const digest=v=>Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,v));
      if(digest(f.getBlob().getBytes())!==digest(b))throw new Error('Upload ID belongs to different image');
      return {fileId:f.getId()};
    }
    const file=folder.createFile(Utilities.newBlob(b,req.mime,name));familyPrivatePhoto_(file.getId());
    return {fileId:file.getId()};
  }finally{lock.releaseLock();}
}
function familyPhotoPreview(req){
  familyOwner_();
  if(!req||typeof req.id!=='string')throw new Error('Photo ID required');
  const record=familyTable_(familySpreadsheet_(),'PHOTOS').rows.find(r=>r.record.id===req.id);
  if(!record)throw new Error('Photo not found');
  const file=familyPrivatePhoto_(record.record.drive_file_id),blob=file.getThumbnail();
  const link='https://drive.google.com/open?id='+encodeURIComponent(file.getId());
  if(!blob||!['image/jpeg','image/png'].includes(blob.getContentType()))return {url:link,preview:null};
  const bytes=blob.getBytes();if(bytes.length>512*1024)return {url:link,preview:null};
  return {url:link,preview:'data:'+blob.getContentType()+';base64,'+Utilities.base64Encode(bytes)};
}
