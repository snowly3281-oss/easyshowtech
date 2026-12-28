import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {planProductImport, parseCSV, validImportLeadTime, createValidatedProducts} from './product-import-validation.mjs'
const header='sku,title,series_slug,summary,materials,customization_options,moq,production_lead_time,price_display,keySpecs'
const valid='TEST-001,Display,series,"Quote, with comma",Aluminum,Logo printing,10,7-15 days,quote,Material: Aluminum'
const plan=(...rows)=>planProductImport([header,...rows].join('\n'),{seriesMap:{series:'series.1'},serviceMap:{}})
test('fixed template has exact row widths and maps all original examples without changing columns',()=>{
 const text=readFileSync(new URL('../../products-import-template.csv',import.meta.url),'utf8')
 const rows=parseCSV(text)
 assert.equal(rows[0].cells.length,25)
 assert.ok(rows.slice(1).every(row=>row.cells.length===25))
 const result=planProductImport(text)
 assert.deepEqual(result.errors,[])
 assert.equal(result.docs.length,8)
 const steel=result.docs.find(x=>x.doc.sku==='ES-STL-20X30').doc
 assert.equal(steel.productionLeadTime,'15-21 days')
 assert.equal(steel.moq,20)
 assert.deepEqual(steel.materials,['Galvanized steel','850D PVC'])
 assert.equal(steel.keySpecs[0].label,'Size')
 const background=result.docs.find(x=>x.doc.sku==='ES-BD-10X10').doc
 assert.equal(background.productionLeadTime,'5-10 days')
 assert.equal(background.moq,200)
})
test('unquoted comma, missing empty column, and excess field are rejected at the correct row',()=>{
 for (const row of [valid.replace('"Quote, with comma"','Quote, with comma'),valid.replace(',Aluminum,',','),valid+',extra']) {
  const result=plan(valid,row.replace('TEST-001','TEST-002'))
  assert.equal(result.docs.length,1)
  assert.match(result.errors.join(' '),/Line 3 \[TEST-002\].*columns/)
 }
})
test('quotes support escaped quotes and multiline values; malformed quotes stop entire parse',()=>{
 assert.deepEqual(parseCSV('a,b\n"hello, ""world""","line 1\nline 2"')[1].cells,['hello, "world"','line 1\nline 2'])
 assert.throws(()=>parseCSV('a,b\n"bad,b'),/unclosed/)
 assert.throws(()=>parseCSV('a,b\n"bad"x,b'),/unexpected/)
})
test('units and field types are enforced, examples cannot be interpreted as lead time',()=>{
 for (const value of ['50','200','100','Galvanized steel;850D PVC','Aluminum alloy;Polyester fabric','7-15']) assert.equal(validImportLeadTime(value),false)
 for (const value of ['','7-15 days','2 weeks','Confirm after artwork approval and order details','Confirmed at quotation']) assert.equal(validImportLeadTime(value),true)
 for (const row of [valid.replace(',10,',',Aluminum,'),valid.replace(',10,',',0,'),valid.replace('7-15 days','50'),valid.replace(',quote,',',20,'),valid.replace(',quote,',',show,')]) assert.ok(plan(row).errors.length)
})
test('invalid headings and duplicate SKU/slug fail validation',()=>{
 assert.match(planProductImport(header+',key_specs\n'+valid+',foo').errors.join(' '),/Duplicate CSV columns/)
 assert.ok(plan(valid,valid).errors.length)
 assert.ok(planProductImport(header.replace('moq','typo')+'\n'+valid).errors.length)
})
test('any invalid row blocks all mutations; existing records and drafts are never overwritten',async()=>{
 let writes=0,queries=0
 const client={fetch:async()=>{queries++;return [{_id:'drafts.product.test-001',sku:'TEST-001'}]},transaction:()=>{writes++;throw Error('unexpected write')}}
 await assert.rejects(createValidatedProducts(client,plan(valid,valid+',extra')),/validation errors/)
 assert.equal(queries,0)
 await assert.rejects(createValidatedProducts(client,plan(valid)),/Existing product/)
 assert.equal(writes,0)
})
test('valid new products use one atomic create-only transaction, including reference mapping',async()=>{
 const result=plan(valid)
 assert.deepEqual(result.errors,[])
 const mutations=[]
 let commits=0
 const tx={create(doc){mutations.push(doc);return this},commit(){commits++;return {ok:true}}}
 await createValidatedProducts({fetch:async()=>[],transaction:()=>tx},result)
 assert.equal(commits,1)
 assert.equal(mutations[0].moq,10)
 assert.equal(mutations[0].series._ref,'series.1')
 assert.equal(mutations[0].keySpecs[0].value,'Aluminum')
})
