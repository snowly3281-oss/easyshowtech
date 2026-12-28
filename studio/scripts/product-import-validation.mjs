// Pure CSV planning and validation. No file, network or write side effects.
const aliases = {keySpecs: 'key_specs'}
const supported = new Set([
  'sku', 'title', 'slug', 'series_slug', 'summary', 'description', 'key_specs',
  'printing_service_slugs', 'customization_options', 'materials', 'moq',
  'production_lead_time', 'price_display', 'price', 'price_min', 'price_max',
  'currency', 'sort_order', 'is_featured', 'is_active', 'meta_title',
  'meta_description', 'warranty',
])
const reserved = new Set(['mainImage', 'galleryImages', 'keyFeatures', 'variants'])
const required = ['sku', 'title', 'series_slug', 'summary']

// CSV quoting is strict: commas, newlines and literal quotes within any value
// must be quoted. Preserve physical row numbers for actionable error messages.
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const records = []
  let row = [], field = '', mode = 'start', line = 1, startLine = 1
  const pushField = () => { row.push(field); field = ''; mode = 'start' }
  const pushRow = () => { pushField(); records.push({line: startLine, cells: row}); row = [] }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    // Comment lines are accepted only before the header.
    if (!records.length && !row.length && mode === 'start' && !field && c === '#') {
      while (i < text.length && text[i] !== '\n') i++
      line++; startLine = line; continue
    }
    if (mode === 'quoted') {
      if (c === '"') {
        if (text[i+1] === '"') { field += '"'; i++ }
        else mode = 'closed'
      } else { field += c; if (c === '\n') line++ }
    } else if (c === ',') pushField()
    else if (c === '\n') {
      if (row.length || field || mode !== 'start') pushRow()
      line++; startLine = line
    } else if (mode === 'closed') throw new Error(`CSV line ${line}: unexpected character after closing quote`)
    else if (c === '"') {
      if (mode !== 'start') throw new Error(`CSV line ${line}: unexpected quote in unquoted field`)
      mode = 'quoted'
    } else { field += c; mode = 'plain' }
  }
  if (mode === 'quoted') throw new Error(`CSV line ${startLine}: unclosed quoted field`)
  if (row.length || field || mode !== 'start') pushRow()
  return records.filter(record => record.cells.some(cell => cell.trim()))
}

const array = value => value ? value.split(';').map(x=>x.trim()).filter(Boolean) : []
const integer = value => /^\d+$/.test(value) && Number.isSafeInteger(Number(value))
const amount = value => /^\d+(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value))
const slugFrom = value => value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
const skuId = sku => 'product.' + slugFrom(sku)

// Keep unknown timing blank; accept explicit English time units and approved
// conditional wording, never a quantity alone or materials masquerading as time.
export function validImportLeadTime(value) {
  return !value || /^(?:\d+\s*(?:[-–—]\s*\d+\s*)?(?:business\s+|working\s+)?(?:hours?|days?|weeks?|months?)(?:\s+(?:after|from)\s+.+)?|(?:to be\s+)?confirm(?:ed)?\s+(?:at|after|upon|with|during)\s+(?:quotation|order|artwork|payment|approval|confirmation).*|on request|upon request)$/i.test(value.trim())
}

function strictSpecs(value) {
  const parts = array(value)
  return parts.map((part,i) => {
    const colon = part.indexOf(':')
    if (colon < 1 || !part.slice(0,colon).trim() || !part.slice(colon+1).trim()) throw new Error('key_specs requires Label: Value pairs separated by semicolons')
    return {_key:`spec${i}`,label:part.slice(0,colon).trim(),value:part.slice(colon+1).trim()}
  })
}

export function planProductImport(text, {seriesMap, serviceMap} = {}) {
  let records
  try { records = parseCSV(text) } catch (error) { return {docs:[],errors:[error.message]} }
  if (records.length < 2) return {docs:[],errors:['CSV has no product rows']}
  const header = records[0].cells.map(cell => aliases[cell.trim()] || cell.trim())
  const errors = []
  if (new Set(header).size !== header.length) errors.push('Duplicate CSV columns (including aliases)')
  for (const col of header) if (!supported.has(col) && !reserved.has(col)) errors.push(`Unknown CSV column: ${col || '(empty)'}`)
  for (const field of required) if (!header.includes(field)) errors.push(`Missing required column: ${field}`)
  if (errors.length) return {docs:[],errors}
  const docs = [], seen = new Set(), slugs = new Set()
  for (const {line,cells} of records.slice(1)) {
    const sku = cells[header.indexOf('sku')]?.trim() || '(no SKU)'
    const issue = message => errors.push(`Line ${line} [${sku}]: ${message}`)
    if (cells.length !== header.length) {
      issue(`expected ${header.length} columns, found ${cells.length}; quote values containing commas and keep empty fields`)
      continue
    }
    const before = errors.length
    const row = Object.fromEntries(header.map((key,i)=>[key,cells[i].trim()]))
    const get = key => row[key] || ''
    for (const name of required) if (!get(name)) issue(`Missing required: ${name}`)
    for (const name of reserved) if (get(name)) issue(`${name} is not supported by this CSV importer; set it in Studio instead`)
    if (get('sku') && (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(sku) || !slugFrom(sku))) issue('SKU must contain letters/numbers and optional . _ -')
    const id = skuId(sku)
    if (seen.has(id)) issue('Duplicate SKU or normalized document ID in batch')
    seen.add(id)
    const slug = get('slug') || slugFrom(get('title'))
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) issue('Invalid product slug')
    if (slugs.has(slug)) issue('Duplicate product slug in batch')
    slugs.add(slug)
    if (seriesMap && get('series_slug') && !seriesMap[get('series_slug')]) issue(`Unknown series_slug: ${get('series_slug')}`)
    const services = array(get('printing_service_slugs'))
    if (serviceMap) for (const service of services) if (!serviceMap[service]) issue(`Unknown printing_service_slug: ${service}`)
    const mode = get('price_display') || 'quote'
    if (!['quote','show','range'].includes(mode)) issue('price_display must be quote, show or range')
    for (const name of ['price','price_min','price_max']) if (get(name) && !amount(get(name))) issue(`${name} must be a nonnegative number`)
    if (mode === 'show' && !get('price')) issue('price_display=show requires price')
    if (mode === 'range' && (!get('price_min') || !get('price_max') || Number(get('price_min'))>Number(get('price_max')))) issue('price_display=range requires price_min <= price_max')
    if (mode === 'quote' && ['price','price_min','price_max'].some(name=>get(name))) issue('price_display=quote requires empty price fields')
    if (mode === 'show' && (get('price_min')||get('price_max'))) issue('price_display=show may only use price')
    if (mode === 'range' && get('price')) issue('price_display=range may only use price_min and price_max')
    if (get('currency') && !['USD','EUR','GBP','CNY'].includes(get('currency'))) issue('Unsupported currency')
    if (get('moq') && (!integer(get('moq')) || Number(get('moq'))<1)) issue('moq must be a positive integer')
    if (get('sort_order') && !integer(get('sort_order'))) issue('sort_order must be a nonnegative integer')
    if (!validImportLeadTime(get('production_lead_time'))) issue('production_lead_time must be a duration with unit (e.g. 7-15 days), confirmation at quotation, or blank')
    for (const key of ['is_active','is_featured']) if (get(key) && !/^(?:true|false)$/i.test(get(key))) issue(`${key} must be true or false`)
    let specs
    try { specs = strictSpecs(get('key_specs')) } catch(error) { issue(error.message) }
    if (errors.length !== before) continue

    const doc = {_type:'product',_id:id,sku,title:get('title'),slug:{_type:'slug',current:slug},summary:get('summary'),
      isActive:get('is_active').toLowerCase()!=='false',isFeatured:get('is_featured').toLowerCase()==='true',priceDisplay:mode}
    for (const [column,key] of [['description','description'],['meta_title','metaTitle'],['meta_description','metaDescription'],['production_lead_time','productionLeadTime'],['warranty','warranty']]) if (get(column)) doc[key]=get(column)
    for (const [column,key] of [['moq','moq'],['sort_order','sortOrder']]) if (get(column)) doc[key]=Number(get(column))
    if (seriesMap) doc.series={_type:'reference',_ref:seriesMap[get('series_slug')]}
    if (serviceMap && services.length) doc.printingServices=services.map((service,i)=>({_type:'reference',_key:`service${i}`,_ref:serviceMap[service]}))
    for (const [column,key] of [['materials','materials'],['customization_options','customizationOptions']]) if (array(get(column)).length) doc[key]=array(get(column))
    if (specs.length) doc.keySpecs=specs
    if (mode==='show') { doc.price=Number(get('price')); doc.currency=get('currency')||'USD' }
    if (mode==='range') { doc.priceMin=Number(get('price_min')); doc.priceMax=Number(get('price_max')); doc.currency=get('currency')||'USD' }
    docs.push({line,doc})
  }
  return {docs,errors}
}

// This must run before any mutation. The use of transaction.create instead of
// replace protects existing product documents even if an ID appears after the check.
export async function createValidatedProducts(client, plan) {
  if (plan.errors.length || !plan.docs.length) throw new Error('Batch has validation errors or no products; nothing written')
  const docs = plan.docs.map(x=>x.doc)
  if (docs.some(doc=>!doc.series?._ref)) throw new Error('Series references have not been verified; nothing written')
  const ids = docs.flatMap(x=>[x._id,`drafts.${x._id}`])
  const skus = docs.map(x=>x.sku.toLowerCase())
  const slugs = docs.map(x=>x.slug.current)
  const conflicts = await client.fetch('*[_type == "product" && (_id in $ids || lower(sku) in $skus || slug.current in $slugs)]{_id,sku}',{ids,skus,slugs})
  if (conflicts.length) throw new Error('Existing product or draft conflicts with batch; nothing written: '+conflicts.map(x=>x.sku||x._id).join(', '))
  const transaction = client.transaction()
  for (const doc of docs) transaction.create(doc)
  return transaction.commit()
}
