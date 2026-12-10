const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({window:{}});vm.runInContext(fs.readFileSync('gas/ReportCore.html','utf8').replace(/^<script>\s*|\s*<\/script>\s*$/g,''),ctx);
const c=ctx.window.FamilyReport;
const tables={TRIPS:{rows:[{data:{id:'a',start_date:'2026-12-01'}}]},ACTIVITIES:{rows:[{data:{trip_id:'a',place_id:'p'}},{data:{trip_id:'a',place_id:'p'}}]},PLACES:{rows:[{data:{id:'p',name:'Example',latitude:'36',longitude:'127'}}]}};
const r=c.calculate(tables,'2026-12');assert.equal(r.trips.length,1);assert.equal(r.destinations[0].visits,1);assert.equal(c.plot(r.destinations)[0].x,50);assert.equal(c.coordinates({latitude:'91',longitude:'127'}),null);
vm.runInContext(fs.readFileSync('gas/Code.gs','utf8')+'\n'+fs.readFileSync('gas/Backup.gs','utf8')+'\nthis.schema=FAMILY_SCHEMA;',ctx);
const b={format:'family-metadata-v1',tables:Object.fromEntries(Object.entries(ctx.schema).map(([k,h])=>[k,[h]]))};assert.equal(ctx.familyBackupValidate_(b).tables,17);assert.throws(()=>ctx.familyBackupValidate_({...b,format:'bad'}));assert.throws(()=>ctx.familyBackupValidate_({...b,tables:{...b.tables,TRIPS:[['bad']]}}));console.log('7 report/backup checks passed');
