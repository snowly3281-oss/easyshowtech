// A single presentation policy for a product's overview and detailed specs.
// Work only with authored catalog fields; do not infer specifications from a
// title, a photo, or the dimensions of an unrelated/selected default variant.
export interface Fact {
  label?: string | null
  value?: string | null
  unit?: string | null
  note?: string | null
}
interface ProductFacts {
  title?: string | null
  sku?: string | null
  moq?: string | number | null
  seriesTitle?: string | null
  productCategory?: {title?: string | null} | null
  keySpecs?: Fact[] | null
  specifications?: Fact[] | null
  productFamily?: {sharedSpecifications?: Fact[] | null} | null
  materials?: string[] | null
  customizationOptions?: string[] | null
  keyFeatures?: Array<{title?: string | null; description?: string | null}> | null
  variants?: Array<{variantName?: string | null; sizeLabel?: string | null; attributes?: {size?: string | null} | null}> | null
}
export type DisplayFact = {label: string; value: string; note?: string}

export const normalized = (s?: string | null) =>
  (s ?? '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()
const clean = (s?: string | null) => (s ?? '').trim()
const same = (a?: string | null, b?: string | null) => normalized(a) === normalized(b)

export function uniqueText(values: Array<string | null | undefined> = []): string[] {
  return [...new Map(values.filter(v => normalized(v)).map(v => [normalized(v), clean(v)])).values()]
}

function displayFact(row: Fact): DisplayFact | null {
  const label = clean(row.label)
  const value = clean(row.value)
  if (!normalized(label) || !normalized(value)) return null
  const unit = clean(row.unit)
  const combined = unit && !normalized(value).endsWith(' ' + normalized(unit)) && !same(value, unit) ? value + ' ' + unit : value
  return {label, value: combined, ...(clean(row.note) ? {note: clean(row.note)} : {})}
}
const toFacts = (rows: Fact[] = []) => rows.map(displayFact).filter((row): row is DisplayFact => Boolean(row))

function uniqueFacts(rows: DisplayFact[]) {
  const result: DisplayFact[] = []
  for (const row of rows) {
    if (!result.some(existing => same(existing.label, row.label) && same(existing.value, row.value) && same(existing.note, row.note))) result.push(row)
  }
  return result
}

// Structured model fields take precedence over shared family fields, matching
// the existing PDP behaviour, with case/spacing normalization for labels.
export function structuredFacts(product: ProductFacts): DisplayFact[] {
  return [...new Map(toFacts([
    ...(product.productFamily?.sharedSpecifications ?? []),
    ...(product.specifications ?? []),
  ]).map(row => [normalized(row.label), row])).values()]
}

// Older imports contain explicitly labelled facts inside text arrays. Promote
// only clear label/value pairs; never manufacture or parse numbers from a title.
function taggedFact(text: string): DisplayFact | null {
  const match = text.match(/^([^:：]{1,55})[:：]\s*(.+)$/s)
  return match ? displayFact({label: match[1], value: match[2]}) : null
}

const internalPlaceholder = (value: string) => /before publication|before publishing|待发布|发布前|内部确认/i.test(value)
const sensitiveFallback = (label: string) => /\b(?:wind|load|capacity|certification|certified|rating)\b|承重|抗风|认证/i.test(label)
const eligible = (row: DisplayFact) => !internalPlaceholder(row.value) && !sensitiveFallback(row.label)
const lessUseful = (row: DisplayFact) => /^(?:brand|catalog reference|reference|sku|minimum order(?: quantity)?|moq)$/i.test(row.label)

// A small overview derived from real model data. Do not use a single variant's
// dimensions as though they applied to a multi-variant product.
export function glanceFacts(product: ProductFacts, t: (key: string) => string = key => key): DisplayFact[] {
  const curated = uniqueFacts(toFacts(product.keySpecs ?? [])).filter(row => !internalPlaceholder(row.value))
  if (curated.length) return curated.slice(0, 4)

  const candidates = structuredFacts(product).filter(eligible)
  const legacy = uniqueText([...(product.customizationOptions ?? []), ...(product.materials ?? [])])
    .map(taggedFact).filter((row): row is DisplayFact => Boolean(row && eligible(row)))
  const variants = (product.variants ?? []).filter(variant => normalized(variant.variantName))
  const authoredSizes = variants.map(variant => clean(variant.sizeLabel || variant.attributes?.size))
  const sizes = uniqueText(authoredSizes)
  const sizeSummary = sizes.join(' · ')
  const hasModelSize = candidates.some(row => /^(?:nominal size|open size|footprint|actual footprint|size|available .*sizes?|table length options)$/i.test(row.label))
  // Promote a size summary only when the complete set is authored; never take
  // the default variant's size as representative of other options.
  const variantSize = !hasModelSize && authoredSizes.length && authoredSizes.every(Boolean) && sizeSummary.length <= 100
    ? [{label:t('Size options'),value:sizeSummary}] : []
  const ordered = [...variantSize, ...candidates, ...legacy].sort((a, b) => Number(lessUseful(a)) - Number(lessUseful(b)))
  const result: DisplayFact[] = []
  const add = (row: DisplayFact) => {
    if (normalized(row.value) && !result.some(x => same(x.label, row.label) || same(x.value, row.value)) && result.length < 4) result.push(row)
  }
  ordered.forEach(add)
  // An authored choice or feature can fill an otherwise sparse overview.
  const untaggedOptions = uniqueText(product.customizationOptions ?? [])
    .filter(value => !taggedFact(value) && !internalPlaceholder(value))
  if (untaggedOptions.length && result.length < 3) add({label:t('Customization options'), value:untaggedOptions.join(' · ')})
  const materials = uniqueText(product.materials ?? []).filter(value => !taggedFact(value) && !internalPlaceholder(value))
  if (materials.length && result.length < 3) add({label:t('Product details'), value:materials.join(' · ')})
  if (!result.length) {
    const feature = product.keyFeatures?.find(f => normalized(f.title) && !internalPlaceholder(f.title!))
    if (feature?.title) add({label:t('Key features'), value:feature.title})
  }
  if (result.length < 2 && product.moq != null && normalized(String(product.moq))) add({label:'MOQ',value:String(product.moq)})
  if (result.length < 2 && (product.productCategory?.title || product.seriesTitle)) add({label:t('Product category'),value:product.productCategory?.title || product.seriesTitle!})
  if (!result.length && product.sku) add({label:'SKU',value:product.sku})
  if (!result.length && product.title) add({label:t('Product'),value:product.title})
  // Even an incomplete catalog document gets a truthful request-for-quote cue,
  // rather than an empty band or invented technical details.
  if (!result.length) add({label:t('Product details'),value:t('Request a quote')})
  return result
}

// Keep detail rows if their label/value differ or they add a note. An overview
// with the same note (or a richer note) already communicates an exact fact.
export function coveredBy(row: DisplayFact, overview: DisplayFact[]) {
  return overview.some(item => same(item.label,row.label) && same(item.value,row.value) && (!row.note || same(item.note,row.note)))
}

export function detailedFacts(product: ProductFacts, overview: DisplayFact[]) {
  const model = structuredFacts(product)
  const keys = uniqueFacts(toFacts(product.keySpecs ?? []))
  // Preserve the previous model-vs-key preference, while retaining curated
  // facts beyond the first four instead of losing them from the product page.
  const base = model.length ? [...model, ...keys.filter(row => !model.some(m => same(m.label,row.label)))] : keys
  return uniqueFacts(base).filter(row => !coveredBy(row, overview))
}

// Conservative deduplication of list entries. Match full text, a labelled
// label/value pair, or an exact material value with an explicitly material
// label. Never discard a longer/different value or a distinct qualification.
export function detailList(values: string[] | null | undefined, facts: DisplayFact[], materialList = false, groupedLabel?: string): string[] {
  return uniqueText(values ?? []).filter(value => {
    const tagged = taggedFact(value)
    if (tagged && coveredBy(tagged,facts)) return false
    if (materialList && facts.some(row =>
      /material|alloy|fabric|材质|材料|matériau|matériel|matéria|werkstoff|legierung|tessuto/i.test(row.label) && same(row.value,value))) return false
    const untagged = uniqueText(values ?? []).filter(item => !taggedFact(item) && !internalPlaceholder(item))
    if (groupedLabel && untagged.some(item => same(item,value)) && facts.some(row => same(row.label,groupedLabel) && same(row.value,untagged.join(' · ')))) return false
    return true
  })
}

// Some legacy imported products have material text or MOQ numbers stored as
// production time. Do not display units or invent a duration. A genuine
// authored, non-corrupt lead time supersedes this presentation safeguard.
export function productLeadTimeForDisplay(product: {sku?: string | null; productionLeadTime?: string | null}, t: (key: string)=>string = key=>key) {
  const value=product.productionLeadTime?.trim()
  if (!value) return null
  const knownMisplaced: Record<string,string> = {
    'ES-STL-20X30':'galvanized steel;850d pvc',
    'ES-CHR-ALU-BK':'aluminum alloy;polyester fabric',
  }
  if (/^\d+(?:\s*[-–—]\s*\d+)?$/.test(value) || knownMisplaced[product.sku?.toUpperCase()??'']===normalized(value)) {
    return t('Confirmed at quotation')
  }
  return value
}
