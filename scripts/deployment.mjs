import {legacyRedirects} from '../src/data/legacyRedirects.ts'
import {pathToFileURL} from 'node:url'
import {readFile, readdir} from 'node:fs/promises'
import {join} from 'node:path'

export const solutionSlugs = [
  'wedding-party', 'events-trade-shows', 'photography-film',
  'retail-pop-up-stores', 'religious-community', 'education-training',
]

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
const defaultFetch = (url, options = {}) => fetch(url, {...options, signal: AbortSignal.timeout(20_000)})

export async function verifyIndexability({origin, fetchFn = defaultFetch}) {
  const read = async path => {
    const response = await fetchFn(new URL(path, origin))
    if (!response.ok) throw new Error(`Indexing check failed: ${path} HTTP ${response.status}`)
    if (/noindex|none/i.test(response.headers?.get('x-robots-tag') ?? '')) throw new Error(`Indexing blocked by X-Robots-Tag: ${path}`)
    return response.text()
  }
  const robots = await read('/robots.txt')
  if (/^Disallow:\s*\/\s*$/im.test(robots)) throw new Error('robots.txt blocks the entire site')
  if (!robots.includes(`Sitemap: ${origin.origin}/sitemap-index.xml`)) throw new Error('robots.txt must advertise the production sitemap')
  const html = await read('/')
  if (/<meta\b[^>]*name=["'](?:robots|googlebot)["'][^>]*content=["'][^"']*(?:noindex|none)/i.test(html)) throw new Error('Homepage contains a noindex meta tag')
  if (!html.includes(`rel="canonical" href="${origin.origin}/"`)) throw new Error('Homepage canonical does not use the production domain')
  const index = await read('/sitemap-index.xml')
  const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]))
  if (!maps.length || maps.some(url => url.origin !== origin.origin)) throw new Error('Sitemap index points outside the production domain')
  let hasPartsDestination = false
  const partsProductPaths = new Set()
  for (const map of maps) {
    const xml = await read(map.pathname)
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]))
    if (!urls.length || urls.some(url => url.origin !== origin.origin)) throw new Error('Sitemap contains URLs outside the production domain')
    if (urls.some(url => /^(?:\/(?:es|fr|de|it))?\/products\/parts\/?$/.test(url.pathname))) throw new Error('Sitemap contains retired Parts URL')
    if (urls.some(url => url.pathname === '/products/parts-accessories/')) hasPartsDestination = true
    for (const url of urls) {
      if (/^\/products\/parts-accessories\/[^/]+\/[^/]+\/?$/.test(url.pathname)) {
        partsProductPaths.add(url.pathname)
      }
    }
  }
  if (!hasPartsDestination) throw new Error('Sitemap is missing the Parts & Accessories destination')
  // Check every listed English parts PDP and one representative PDP per locale.
  // Use the current sitemap, rather than a hard-coded list of product slugs.
  const paths = [...partsProductPaths]
  const sample = paths[0]
  if (sample) paths.push(...['es', 'fr', 'de', 'it'].map(locale => `/${locale}${sample}`))
  for (let index = 0; index < paths.length; index += 4) {
    await Promise.all(paths.slice(index, index + 4).map(async path => {
      const page = await read(path)
      verifyProductInquiryMarkup(page, path)
      verifyProductOverviewMarkup(page, path)
    }))
  }
}

export function verifyProductInquiryMarkup(html, path) {
  const has = (tag, attribute) => new RegExp(`<${tag}\\b[^>]*\\s${attribute}(?=\\s|=|>)`, 'i').test(html)
  if (has('section', 'data-parts-product-detail') ||
      !has('button', 'data-rfq-live-options') ||
      !has('a', 'data-quote-cta') ||
      !/<dialog\b[^>]*\bid=["']quoteModal["']/i.test(html)) {
    throw new Error(`Product detail must use the standard RFQ and single-product quote interface: ${path}`)
  }
}

export function verifyProductOverviewMarkup(html, path) {
  const sections = html.match(/<section\b[^>]*\sdata-product-glance(?=\s|=|>)[^>]*>[\s\S]*?<\/section>/gi) ?? []
  if (sections.length !== 1 || !/<dt\b[^>]*\bglance__num\b[^>]*>\s*[^<\s][\s\S]*?<\/dt>/i.test(sections[0])) {
    throw new Error(`Product detail must have a nonempty AT A GLANCE: ${path}`)
  }
  if (/<h2\b[^>]*\bmat__title\b/i.test(html)) throw new Error(`Product detail contains the retired standalone Materials section: ${path}`)
}

// Validate a published product list independently of the product templates.
// Only accept site-relative, safe catalogue routes; categories are not passed
// from the Sanity product query.
export function productManifestPaths(paths) {
  if (!Array.isArray(paths) || !paths.length) throw new Error('Product release manifest is empty.')
  const normalized = paths.map(path => {
    if (typeof path !== 'string' || !/^\/products\/(?:[a-zA-Z0-9_-]+\/){0,2}[a-zA-Z0-9_-]+\/?$/.test(path))
      throw new Error(`Invalid product path in release manifest: ${path}`)
    return path.replace(/\/$/, '') + '/'
  })
  return [...new Set(normalized)].sort()
}

export function verifyProductReleaseMarkup(html, path, release) {
  verifyProductInquiryMarkup(html, path)
  verifyProductOverviewMarkup(html, path)
  // Match only the actual rendered header, not scripts or legacy translation
  // dictionaries. A valid deployment marker alone cannot prove a fresh PDP.
  const headers = [...html.matchAll(/<section\b[^>]*\sdata-product-release="([^"]+)"[^>]*>/gi)]
  if (headers.length !== 1 || headers[0][1] !== release) {
    throw new Error(`Product detail has a stale or missing release identity: ${path}`)
  }
  const visible = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
  if (/coral\s*pilates|Coral\s+(?:confirms|confirma|confirme|bestätigt|conferma)\b/i.test(visible)) {
    throw new Error(`Product detail contains retired brand copy: ${path}`)
  }
  const groups = [...visible.matchAll(/<h3\b[^>]*\bclass="[^"]*\bspecgroup__label\b[^"]*"[^>]*>([\s\S]*?)<\/h3>/gi)]
    .map(match => match[1].replace(/<[^>]*>/g, '').trim().replace(/\s+/g, ' ').toLowerCase())
  if (groups.length !== new Set(groups).size) throw new Error(`Product detail contains duplicate specification headings: ${path}`)
}

export async function verifyProductArtifact({paths, release, root = 'dist/client'}) {
  const products = productManifestPaths(paths)
  const expected = new Set(products)
  for (const path of products) {
    let html
    try { html = await readFile(join(root, path.slice(1), 'index.html'), 'utf8') }
    catch (error) {
      if (error.code !== 'ENOENT') throw error
      try { html = await readFile(join(root, path.slice(1, -1) + '.html'), 'utf8') }
      catch (error) { throw new Error(`Expected published product missing from build: ${path}`, {cause: error}) }
    }
    verifyProductReleaseMarkup(html, path, release)
  }
  // If the catalogue changed between the preflight query and build, fail
  // safely rather than releasing products that were not in the test manifest.
  for (const entry of await readdir(join(root, 'products'), {recursive: true, withFileTypes: true})) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue
    const file = join(entry.parentPath, entry.name)
    const html = await readFile(file, 'utf8')
    if (!/<section\b[^>]*\sdata-product-release="/i.test(html)) continue
    const path = '/' + file.slice(root.replace(/\/$/, '').length + 1).replace(/(?:\/index)?\.html$/, '/')
    if (!expected.has(path)) throw new Error(`Product catalogue changed during build; rebuild before publishing: ${path}`)
  }
  return products.length
}

export async function verifyProductPages({origin, paths, release, fetchFn = defaultFetch}) {
  const english = productManifestPaths(paths)
  const all = english.flatMap(path => ['', '/es', '/fr', '/de', '/it'].map(prefix => prefix + path))
  for (let index = 0; index < all.length; index += 10) {
    await Promise.all(all.slice(index, index + 10).map(async path => {
      const response = await fetchFn(new URL(path, origin), {redirect: 'manual', headers: {'Cache-Control': 'no-cache'}})
      if (response.status !== 200) throw new Error(`Published product detail must return 200: ${path} (HTTP ${response.status})`)
      verifyProductReleaseMarkup(await response.text(), path, release)
    }))
  }
  return all.length
}

export async function verifyLegacyRedirects({origin, fetchFn = defaultFetch}) {
  for (const [path, destination] of Object.entries(legacyRedirects)) {
    const response = await fetchFn(new URL(`${path}/`, origin), {redirect: 'manual'})
    const location = response.headers?.get('location')
    if (response.status !== 301 || !location || new URL(location, origin).href !== new URL(destination, origin).href) {
      throw new Error(`Legacy URL must permanently redirect to its catalogue destination: ${path}`)
    }
    const target = await fetchFn(new URL(destination, origin))
    if (!target.ok || /noindex|none/i.test(target.headers?.get('x-robots-tag') ?? '') || !(await target.text()).includes('<h1')) {
      throw new Error(`Legacy redirect destination is unavailable or blocked: ${destination}`)
    }
  }
}

export async function verifyPartsRedirects({origin, fetchFn = defaultFetch}) {
  const query = '?utm_source=parts_check&x=a%20b&x=c'
  for (const prefix of ['', '/es', '/fr', '/de', '/it']) {
    const destination = `${prefix}/products/parts-accessories/`
    // Both slash forms must redirect directly, with or without a query.
    await Promise.all(['', '/'].flatMap(slash => ['', query].map(async search => {
      const path = `${prefix}/products/parts${slash}${search}`
      const response = await fetchFn(new URL(path, origin), {redirect: 'manual'})
      const location = response.headers?.get('location')
      if (response.status !== 301 || !location || new URL(location, origin).href !== new URL(`${destination}${search}`, origin).href) {
        throw new Error(`Parts URL must directly redirect (301) and preserve parameters: ${path}`)
      }
    })))
    const target = await fetchFn(new URL(destination, origin), {redirect: 'manual'})
    if (target.status !== 200 || /noindex|none/i.test(target.headers?.get('x-robots-tag') ?? '') || !(await target.text()).includes('<h1')) {
      throw new Error(`Parts redirect destination is unavailable or blocked: ${destination}`)
    }
  }
}

export async function verifyDeployment({commit, runId, productPaths, baseUrl = 'https://easyshowtech.com', attempts = 24, fetchFn = defaultFetch, sleep = delay, log = console.log}) {
  if (!/^[a-f0-9]{40}$/.test(commit ?? '')) throw new Error('Expected a full Git commit SHA.')
  const origin = new URL(baseUrl)
  if (origin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(origin.hostname)) throw new Error('Deployment checks require HTTPS.')
  let lastError
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const url = new URL('/deployment.json', origin)
      url.search = new URLSearchParams({verify: `${commit}-${runId ?? ''}-${Date.now()}`}).toString()
      const response = await fetchFn(url, {headers: {'Cache-Control': 'no-cache'}})
      if (!response.ok) throw new Error(`Deployment marker returned HTTP ${response.status}`)
      const marker = await response.json()
      if (marker.commit !== commit || (runId && marker.runId !== String(runId))) throw new Error('The domain is still serving a different deployment version.')
      // Check representative public output, not just a successful upload.
      for (const slug of solutionSlugs) {
        const page = await fetchFn(new URL(`/solutions/${slug}?verify=${commit}`, origin))
        if (!page.ok || !(await page.text()).includes('<h1')) throw new Error(`Solution page failed verification: ${slug}`)
      }
      await verifyIndexability({origin, fetchFn})
      if (productPaths) {
        const count = await verifyProductPages({origin, paths: productPaths, release: `${commit}:${runId}`, fetchFn})
        log(`Verified ${count} published product details across all five locales.`)
      }
      await verifyLegacyRedirects({origin, fetchFn})
      await verifyPartsRedirects({origin, fetchFn})
      log(`Verified ${origin.origin}: ${commit.slice(0, 12)} (${solutionSlugs.length} solution pages).`)
      return marker
    } catch (error) {
      lastError = error
      if (attempt + 1 < attempts) {
        log(`Waiting for the expected production version (${attempt + 1}/${attempts}).`)
        await sleep(10_000)
      }
    }
  }
  throw new Error(`Production verification failed: ${lastError?.message}`)
}

export async function waitForWorkflow({repository, commit, fetchFn = defaultFetch, sleep = delay, log = console.log, attempts = 100}) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository ?? '') || !/^[a-f0-9]{40}$/.test(commit ?? '')) throw new Error('Invalid repository or commit.')
  let lastState = ''
  for (let attempt = 0; attempt < attempts; attempt++) {
    // Recent-run listing avoids delayed indexing by head_sha immediately after a
    // push. A unique request key prevents an empty first result being cached.
    const response = await fetchFn(`https://api.github.com/repos/${repository}/actions/workflows/deploy.yml/runs?per_page=10&poll=${Date.now()}-${attempt}`, {
      headers: {Accept: 'application/vnd.github+json', 'Cache-Control': 'no-cache', 'User-Agent': 'Easyshow-Publisher', ...(process.env.GH_TOKEN ? {Authorization: `Bearer ${process.env.GH_TOKEN}`} : {})},
    })
    if (!response.ok) throw new Error(`Cannot read deployment status (HTTP ${response.status}). Check https://github.com/${repository}/actions`)
    const data = await response.json()
    const run = (data.workflow_runs ?? []).find(entry => entry.head_sha === commit && (!entry.event || entry.event === 'push'))
    const state = run ? `${run.status}:${run.conclusion ?? ''}` : 'waiting for GitHub'
    if (state !== lastState) { log(run ? `${state} — ${run.html_url}` : state); lastState = state }
    if (run?.status === 'completed') {
      if (run.conclusion !== 'success') throw new Error(`Deployment ${run.conclusion}: ${run.html_url}`)
      return run
    }
    await sleep(15_000)
  }
  throw new Error(`Deployment is still pending. Check https://github.com/${repository}/actions`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [command, commit, value] = process.argv.slice(2)
    const manifest = process.env.PRODUCT_PAGE_MANIFEST
    const productPaths = manifest ? JSON.parse(await readFile(manifest, 'utf8')) : undefined
    if (command === 'artifact') {
      const count = await verifyProductArtifact({paths: productPaths, release: `${commit}:${value}`})
      console.log(`Verified ${count} English product details in the build artifact.`)
    }
    else if (command === 'verify') await verifyDeployment({commit, runId: value, productPaths})
    else if (command === 'wait') {
      const run = await waitForWorkflow({repository: value, commit})
      await verifyDeployment({commit, runId: run.id})
    } else throw new Error('Usage: node scripts/deployment.mjs artifact SHA RUN_ID | verify SHA [RUN_ID] | wait SHA OWNER/REPO')
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
