const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('gas/Data.gs','utf8');
const ctx = vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'owner@example.test'})},Session:{getActiveUser:()=>({getEmail:()=> 'owner@example.test'})}});
vm.runInContext(code,ctx);
const checks = [
  ["owner accepted",()=>ctx.familyOwner_()],
  ["invalid date",()=>assert.throws(()=>ctx.familyValidate_('PLANS',{id:'test_0001',title:'Example',status:'planned',start_date:'2026-02-30'}))],
  ["valid plan",()=>ctx.familyValidate_('PLANS',{id:'test_0001',title:'Example',status:'planned',start_date:'2026-02-28'})],
  ["invalid status",()=>assert.throws(()=>ctx.familyValidate_('PLANS',{id:'test_0001',title:'Example',status:'auto_confirmed'}))],
  ["missing research source",()=>assert.throws(()=>ctx.familyValidate_('RESEARCH',{id:'test_0001',title:'Example',source_url:'',checked_at:'2026-12-10T00:00:00Z',status:'new'}))],
  ["formula escaped",()=>assert.equal(ctx.familyCell_('=1+1'),"'=1+1")],
  ["ordinary text",()=>assert.equal(ctx.familyCell_('Example'),'Example')],
  ["negative expense",()=>assert.throws(()=>ctx.familyValidate_('EXPENSES',{id:'test_0001',amount:'-10'}))],
  ["invalid field type",()=>assert.throws(()=>ctx.familyText_({}))],
  ["denied nonowner",()=>{ctx.Session.getActiveUser=()=>({getEmail:()=>''});assert.throws(()=>ctx.familyOwner_());}]
];
for (const [name,fn] of checks){fn();console.log('PASS',name);}
console.log(checks.length+' checks passed');
