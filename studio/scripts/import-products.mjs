/**
 * New-product CSV importer. Validate the entire batch first. No existing
 * product/draft is replaced; edits belong in Studio or a separately reviewed
 * patch with revision guards. Default is a structural dry run.
 *   node studio/scripts/import-products.mjs --csv=./new-products.csv
 *   node studio/scripts/import-products.mjs --csv=./new-products.csv --write
 */
import {readFileSync, existsSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {planProductImport, createValidatedProducts} from './product-import-validation.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const template = path.resolve(__dirname,'../../products-import-template.csv')
const argv = process.argv.slice(2)
const write = argv.includes('--write')
const csvIndex = argv.indexOf('--csv')
const explicitCsv = argv.find(arg=>arg.startsWith('--csv='))?.slice(6) || (csvIndex>=0 ? argv[csvIndex+1] : null)
const csvPath = explicitCsv ? path.resolve(explicitCsv) : template

async function main() {
  if (write && (!explicitCsv || csvPath===template)) throw new Error('Write mode requires an explicit, factory-reviewed CSV other than the example template')
  const input = readFileSync(csvPath,'utf8')
  // No Sanity calls are needed to catch malformed rows, invalid field types or
  // duplicate SKUs. A structural error blocks the entire batch.
  const local = planProductImport(input)
  if (local.errors.length) throw new Error(local.errors.join('\n')+'\nNothing written.')
  for (const file of [path.join(__dirname,'../.env'),path.join(__dirname,'../../.env')]) {
    if (existsSync(file)) { process.loadEnvFile(file); break }
  }
  const token = process.env.SANITY_API_WRITE_TOKEN
  if (write && !token) throw new Error('Missing SANITY_API_WRITE_TOKEN in studio/.env; nothing written')
  let plan=local,client
  if (token) {
    const {createClient}=await import('@sanity/client')
    client = createClient({
      projectId:process.env.PUBLIC_SANITY_PROJECT_ID||'w8rk6k6z',
      dataset:process.env.PUBLIC_SANITY_DATASET||'production',
      apiVersion:process.env.SANITY_API_VERSION||'2024-10-01',
      token,useCdn:false,perspective:'raw',
    })
    const [series,services] = await Promise.all([
      client.fetch('*[_type == "series" && !(_id in path("drafts.**"))]{_id,"slug":slug.current}'),
      client.fetch('*[_type == "service" && !(_id in path("drafts.**"))]{_id,"slug":slug.current}'),
    ])
    plan = planProductImport(input,{seriesMap:Object.fromEntries(series.map(x=>[x.slug,x._id])),serviceMap:Object.fromEntries(services.map(x=>[x.slug,x._id]))})
    if (plan.errors.length) throw new Error(plan.errors.join('\n')+'\nNothing written.')
  }
  for (const {line,doc} of plan.docs) {
    console.log(`Line ${line} [${doc.sku}] ${doc.title} | Material: ${doc.materials?.join('; ')||'(blank)'} | MOQ: ${doc.moq??'(blank)'} | Lead time: ${doc.productionLeadTime||'(blank)'} | Quote mode: ${doc.priceDisplay}`)
  }
  if (!write) {
    console.log(`Dry run: ${plan.docs.length} structurally valid rows; ${client?'references checked, existing products must still be checked before any write':'references and existing-product conflicts not checked without a token'}. Nothing written.`)
    return
  }
  await createValidatedProducts(client,plan)
  console.log(`Created ${plan.docs.length} new products in one transaction; existing products were not replaced.`)
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
