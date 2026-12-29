import {legacyRedirects, legacyRedirect} from '../src/data/legacyRedirects.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {verifyDeployment, waitForWorkflow, solutionSlugs, verifyIndexability, verifyLegacyRedirects, verifyPartsRedirects, verifyProductInquiryMarkup, verifyProductOverviewMarkup} from './deployment.mjs'
import {isReleasePath, createReleasePlan} from './release-plan.mjs'

const sha = 'a'.repeat(40)
const quiet = {sleep: async () => {}, log: () => {}}
const publicPage = url => {
  const {pathname: path, search} = new URL(url)
  const parts = path.match(/^(\/(?:es|fr|de|it))?\/products\/parts\/?$/)
  if (parts) return {status: 301, headers: new Headers({location: `${parts[1] ?? ''}/products/parts-accessories/${search}`})}
  const destination = legacyRedirect(path)
  if (destination) return {status: 301, headers: new Headers({location: new URL(destination, url).href})}
  const body = path === '/robots.txt' ? 'User-agent: *\nAllow: /\nSitemap: https://easyshowtech.com/sitemap-index.xml' :
    path === '/' ? '<h1>Home</h1><link rel="canonical" href="https://easyshowtech.com/">' :
    path === '/sitemap-index.xml' ? '<loc>https://easyshowtech.com/sitemap-0.xml</loc>' :
    path === '/sitemap-0.xml' ? '<loc>https://easyshowtech.com/</loc><loc>https://easyshowtech.com/products/parts-accessories/</loc>' : '<h1>Solution</h1>'
  return {ok: true, status: 200, headers: new Headers(), text: async () => body}
}
const marker = (commit = sha, runId = '42') => ({ok: true, json: async () => ({commit, runId})})
test('new website files are included while credentials and unrelated changes are excluded', () => {
  const plan = createReleasePlan({changed: ['src/pages/index.astro', 'dev.log', 'agent-debug.html'], untracked: ['src/data/new.ts', '.env', 'MEMORY.md', 'public/key.pem', 'studio/.env.production']})
  assert.deepEqual(plan.selected, ['src/data/new.ts', 'src/pages/index.astro'])
  assert.equal(plan.excluded.length, 6)
  assert.equal(isReleasePath('studio/schemaTypes/solution.ts'), true)
  assert.equal(isReleasePath('.github/workflows/deploy.yml'), true)
})
test('pre-staged unrelated files block publishing instead of being bundled into it', () => {
  assert.deepEqual(createReleasePlan({staged: ['MEMORY.md', 'src/pages/index.astro']}).stagedOutside, ['MEMORY.md'])
})
test('accepts only the intended commit and run, then checks all solution pages', async () => {
  const requests = []
  await verifyDeployment({commit: sha, runId: '42', ...quiet, fetchFn: async url => {
    requests.push(String(url)); return String(url).includes('deployment.json') ? marker() : publicPage(url)
  }})
  assert.equal(requests.length, solutionSlugs.length + 5 + Object.keys(legacyRedirects).length * 2 + 25)
})
test('does not accept an older successful deployment', async () => {
  await assert.rejects(verifyDeployment({commit: sha, attempts: 1, ...quiet, fetchFn: async () => marker('b'.repeat(40))}), /different deployment/)
})
test('same commit from a different content rebuild does not pass', async () => {
  await assert.rejects(verifyDeployment({commit: sha, runId: '99', attempts: 1, ...quiet, fetchFn: async () => marker()}), /different deployment/)
})
test('a missing solution page fails release verification', async () => {
  await assert.rejects(verifyDeployment({commit: sha, attempts: 1, ...quiet, fetchFn: async url => String(url).includes('deployment.json') ? marker() : {ok: false}}), /Solution page failed/)
})
test('retries propagation and eventually verifies', async () => {
  let count = 0
  await verifyDeployment({commit: sha, attempts: 2, ...quiet, fetchFn: async url => String(url).includes('deployment.json') ? marker(++count === 1 ? 'b'.repeat(40) : sha) : publicPage(url)})
  assert.equal(count, 2)
})
test('rejects invalid commit before making any requests', async () => {
  await assert.rejects(verifyDeployment({commit: 'main', ...quiet}), /full Git commit/)
})
test('workflow failure is reported instead of being treated as success', async () => {
  await assert.rejects(waitForWorkflow({repository: 'owner/repo', commit: sha, ...quiet, fetchFn: async () => ({ok: true, json: async () => ({workflow_runs: [{head_sha: sha, status: 'completed', conclusion: 'failure', html_url: 'https://github.com/run'}]})})}), /Deployment failure/)
})
test('ignores unrelated runs and waits for the matching commit', async () => {
  let count = 0
  const run = await waitForWorkflow({repository: 'owner/repo', commit: sha, ...quiet, fetchFn: async () => ({ok: true, json: async () => ({workflow_runs: ++count === 1 ? [{head_sha: 'b'.repeat(40), status: 'completed', conclusion: 'success'}] : [{head_sha: sha, id: 42, status: 'completed', conclusion: 'success'}]})})})
  assert.equal(run.id, 42)
})
test('a manual rebuild for the same commit is not confused with its push deployment', async () => {
  const run = await waitForWorkflow({repository: 'owner/repo', commit: sha, ...quiet, fetchFn: async () => ({ok: true, json: async () => ({workflow_runs: [
    {head_sha: sha, event: 'workflow_dispatch', id: 99, status: 'completed', conclusion: 'success'},
    {head_sha: sha, event: 'push', id: 42, status: 'completed', conclusion: 'success'},
  ]})})})
  assert.equal(run.id, 42)
})

test('rejects global noindex headers even when robots allows crawling', async () => {
  await assert.rejects(verifyIndexability({origin: new URL('https://easyshowtech.com'), fetchFn: async url => ({...publicPage(url), headers: new Headers({'X-Robots-Tag': 'noindex, nofollow'})})}), /X-Robots-Tag/)
})
test('rejects sitemap indexes pointing to the old preview domain', async () => {
  await assert.rejects(verifyIndexability({origin: new URL('https://easyshowtech.com'), fetchFn: async url => new URL(url).pathname === '/sitemap-index.xml' ? {ok: true, text: async () => '<loc>https://easyshowtech.pages.dev/sitemap-0.xml</loc>'} : publicPage(url)}), /outside the production domain/)
})

test('legacy mappings accept trailing slashes and leave unknown URLs alone', () => {
  assert.equal(legacyRedirect('/about-us/'), '/about/')
  assert.equal(legacyRedirect('/about-us'), '/about/')
  assert.equal(legacyRedirect('/product/unknown/'), undefined)
  assert.equal(legacyRedirect('/product-category/fabric-stand/80x200cm/'), '/products?series=sign-display')
})
test('a 404 at a legacy URL fails deployment verification', async () => {
  await assert.rejects(verifyLegacyRedirects({origin: new URL('https://easyshowtech.com'), fetchFn: async () => ({status: 404, headers: new Headers()})}), /permanently redirect/)
})
test('a broken catalogue destination fails legacy migration verification', async () => {
  await assert.rejects(verifyLegacyRedirects({origin: new URL('https://easyshowtech.com'), fetchFn: async url => legacyRedirect(new URL(url).pathname) ? publicPage(url) : {ok: false}}), /destination is unavailable/)
})

test('rejects retired Parts addresses in the sitemap even when the new one is present', async () => {
  for (const path of ['/products/parts/', '/es/products/parts']) {
    await assert.rejects(verifyIndexability({origin: new URL('https://easyshowtech.com'), fetchFn: async url => new URL(url).pathname === '/sitemap-0.xml' ? {
      ok: true, headers: new Headers(), text: async () => `<loc>https://easyshowtech.com${path}</loc><loc>https://easyshowtech.com/products/parts-accessories/</loc>`,
    } : publicPage(url)}), /retired Parts URL/)
  }
})
test('rejects a sitemap missing the new Parts destination', async () => {
  await assert.rejects(verifyIndexability({origin: new URL('https://easyshowtech.com'), fetchFn: async url => new URL(url).pathname === '/sitemap-0.xml' ? {
    ok: true, headers: new Headers(), text: async () => '<loc>https://easyshowtech.com/</loc>',
  } : publicPage(url)}), /missing the Parts/)
})
test('Parts verification rejects HTML refresh, extra redirects, and dropped query parameters', async () => {
  for (const failure of ['refresh', '307', 'query']) {
    await assert.rejects(verifyPartsRedirects({origin: new URL('https://easyshowtech.com'), fetchFn: async url => {
      if (failure === 'refresh' && url.pathname === '/products/parts/') return {status: 200, headers: new Headers()}
      if (failure === '307' && url.pathname === '/products/parts') return {status: 307, headers: new Headers({location: '/products/parts/'})}
      if (failure === 'query' && url.pathname === '/fr/products/parts/' && url.search) return {status: 301, headers: new Headers({location: '/fr/products/parts-accessories/'})}
      return publicPage(url)
    }}), /redirect \(301\) and preserve parameters/)
  }
})
test('Parts verification rejects an unavailable localized target', async () => {
  await assert.rejects(verifyPartsRedirects({origin: new URL('https://easyshowtech.com'), fetchFn: async url => url.pathname === '/it/products/parts-accessories/' ? {
    status: 404, headers: new Headers(),
  } : publicPage(url)}), /destination is unavailable/)
})

test('standard product inquiry verification requires actual controls and a quote modal', () => {
  const standard = '<button data-rfq-live-options data-rfq-add></button><a data-quote-cta href="/contact"></a><dialog id="quoteModal"></dialog>'
  assert.doesNotThrow(() => verifyProductInquiryMarkup(standard, '/products/example/'))
  for (const broken of [
    '<section data-parts-product-detail></section>' + standard,
    '<script>const selector = "[data-quote-cta]"</script><button data-rfq-live-options></button>',
    '<button data-rfq-live-options></button><a data-quote-cta></a>',
  ]) assert.throws(() => verifyProductInquiryMarkup(broken, '/products/example/'), /standard RFQ/)
})

test('deployment checks listed parts product details in English and every supported locale', async () => {
  const path = '/products/parts-accessories/fabrics/example/'
  const visited = []
  const standard = '<button data-rfq-live-options data-rfq-add></button><a data-quote-cta></a><dialog id="quoteModal"></dialog><section data-product-glance><dt class="glance__num">10</dt></section>'
  const fetchFn = async url => {
    const {pathname} = new URL(url)
    if (pathname.endsWith(path)) {
      visited.push(pathname)
      return {ok: true, headers: new Headers(), text: async () => standard}
    }
    if (pathname === '/sitemap-0.xml') return {ok: true, headers: new Headers(), text: async () => `<loc>https://easyshowtech.com/products/parts-accessories/</loc><loc>https://easyshowtech.com${path}</loc>`}
    return publicPage(url)
  }
  await verifyIndexability({origin: new URL('https://easyshowtech.com'), fetchFn})
  assert.deepEqual(visited.sort(), ['', '/es', '/fr', '/de', '/it'].map(prefix => prefix + path).sort())
})

test('product overview and detail presentation uses authored facts and avoids exact repetition', async () => {
  const {glanceFacts, detailedFacts, detailList} = await import('../src/lib/productPresentation.ts')
  const product = {
    sku: 'ES-TC-001',
    specifications:[
      {label:'Material',value:'280 g tension fabric'},
      {label:'Fit',value:'Stretch fit'},
      {label:'Table length options',value:'4 ft, 6 ft, 8 ft'},
      {label:'Fabric weight',value:'280',unit:'g'},
      {label:'Care',value:'Cold wash'},
    ],
    materials:['280 g tension fabric',' 280 g tension fabric ','Protective lining'],
  }
  const overview = glanceFacts(product)
  assert.equal(overview.length,4)
  assert.equal(overview[3].value,'280 g')
  assert.deepEqual(detailedFacts(product,overview),[{label:'Care',value:'Cold wash'}])
  assert.deepEqual(detailList(product.materials,[...overview,...detailedFacts(product,overview)],true),['Protective lining'])
})

test('curated facts remain first; distinct detail notes and variable options are not discarded', async () => {
  const {glanceFacts,detailedFacts} = await import('../src/lib/productPresentation.ts')
  const product = {
    keySpecs:[{label:'Width',value:'Modular'},{label:'Frame',value:'Round tube'}],
    specifications:[{label:'Width',value:'Modular',note:'Choose a grid layout'},{label:'Frame',value:'Round tube'},{label:'Diameter',value:'16',unit:'mm'}],
  }
  const overview = glanceFacts(product)
  assert.deepEqual(overview,[{label:'Width',value:'Modular'},{label:'Frame',value:'Round tube'}])
  assert.deepEqual(detailedFacts(product,overview),[{label:'Width',value:'Modular',note:'Choose a grid layout'},{label:'Diameter',value:'16 mm'}])
})

test('legacy fields supply actual facts without promoting internal placeholders or unverified performance claims', async () => {
  const {glanceFacts,detailList} = await import('../src/lib/productPresentation.ts')
  const product = {materials:['Size: 20 x 30 ft','Max wind: 80 km/h','Frame: Hot-dip galvanized steel'],sku:'ES-STL-20X30'}
  const overview = glanceFacts(product)
  assert.deepEqual(overview,[{label:'Size',value:'20 x 30 ft'},{label:'Frame',value:'Hot-dip galvanized steel'}])
  assert.deepEqual(detailList(product.materials,overview,true),['Max wind: 80 km/h'])
  assert.deepEqual(glanceFacts({sku:'TEST',keySpecs:[{label:'Specifications',value:'Confirm with the factory before publication.'}]}),[{label:'SKU',value:'TEST'}])
  assert.ok(glanceFacts({title:'Custom display'}).length)
  assert.ok(glanceFacts({}).length)
})

test('extra curated parameters and non-identical material information are preserved', async () => {
  const {glanceFacts,detailedFacts,detailList} = await import('../src/lib/productPresentation.ts')
  const product={keySpecs:['A','B','C','D','E'].map(label=>({label,value:label==='A'?'Aluminum':'Value '+label})),materials:['Aluminum frame','Aluminum frame']}
  const overview=glanceFacts(product)
  assert.equal(overview.length,4)
  assert.deepEqual(detailedFacts(product,overview),[{label:'E',value:'Value E'}])
  assert.deepEqual(detailList(product.materials,overview,true),['Aluminum frame'])
})

test('deployment rejects missing/empty overview and the duplicate standalone Materials section', () => {
  const overview = '<section data-product-glance><dt class="glance__num">Aluminum</dt></section>'
  assert.doesNotThrow(() => verifyProductOverviewMarkup(overview, '/products/example/'))
  for (const html of ['', '<section data-product-glance></section>', overview+overview]) assert.throws(() => verifyProductOverviewMarkup(html,'/products/example/'), /nonempty AT A GLANCE/)
  assert.throws(() => verifyProductOverviewMarkup(overview+'<h2 class="mat__title">Materials</h2>', '/products/example/'), /retired standalone Materials/)
})

test('variant size overview summarises all authored options, never a default size for an entire product', async () => {
  const {glanceFacts} = await import('../src/lib/productPresentation.ts')
  const product={sku:'ES-EXAMPLE', variants:[{variantName:'Small',sizeLabel:'1.5 × 1.5 m'},{variantName:'Large',sizeLabel:'2 × 2 m'}], specifications:[{label:'Frame material',value:'Aluminum'}]}
  assert.deepEqual(glanceFacts(product),[{label:'Size options',value:'1.5 × 1.5 m · 2 × 2 m'},{label:'Frame material',value:'Aluminum'}])
  product.variants[1].sizeLabel=''
  assert.ok(!glanceFacts(product).some(row=>row.label==='Size options'))
})

test('product release manifest includes all product route designs, excludes unsafe paths', async () => {
  const {productManifestPaths} = await import('./deployment.mjs')
  assert.deepEqual(productManifestPaths(['/products/legacy', '/products/custom-flags/a/', '/products/parts-accessories/tools/b', '/products/hardware/frames/c/', '/products/legacy/']), [
    '/products/custom-flags/a/', '/products/hardware/frames/c/', '/products/legacy/', '/products/parts-accessories/tools/b/',
  ])
  for (const input of [[], ['/products'], ['/products/../about'], ['https://example.com/products/x'], ['/products/x?query=1']]) {
    assert.throws(() => productManifestPaths(input), /manifest|Invalid/)
  }
})

const productRelease = sha+':42'
const releasedPdp = `<section data-product-release="${productRelease}"><button data-rfq-live-options data-rfq-add></button><a data-quote-cta></a><dialog id="quoteModal"></dialog></section><section data-product-glance><dt class="glance__num">10</dt></section><h3 class="specgroup__label">Materials</h3>`

const seoMarkup = path => {
  const origin = 'https://easyshowtech.com'
  const english = path.replace(/^\/(es|fr|de|it)(?=\/)/, '')
  const canonical = origin + path
  const alternates = ['en','es','fr','de','it','x-default'].map(locale => `<link rel="alternate" hreflang="${locale}" href="${origin}${['en','x-default'].includes(locale)?'':'/'+locale}${english}">`).join('')
  return `<head><link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}">${alternates}</head><script type="application/ld+json">${JSON.stringify({'@type':'Product',url:canonical})}</script><script type="application/ld+json">${JSON.stringify({'@type':'BreadcrumbList',itemListElement:[{item:canonical}]})}</script>`
}
const seoPdp = path => seoMarkup(path) + releasedPdp

test('stable product routes and direct public URLs for every locale and catalogue type', async () => {
  const {productDetailPath,productPagePath,cataloguePagePath,productCanonicalUrl} = await import('../src/lib/productRoutes.ts')
  const rows = [
    [{slug:'legacy'}, '/products/legacy'],
    [{slug:'tent',productType:'customDisplay',productCategorySlug:'custom-canopy-tents'},'/products/custom-canopy-tents/tent'],
    [{slug:'frame',productType:'hardware',categorySlug:'aluminum-tent-frames'},'/products/hardware/aluminum-tent-frames/frame'],
    [{slug:'strap',productType:'partAccessory',categorySlug:'tools'},'/products/parts-accessories/tools/strap'],
    [{slug:'x',productType:'customDisplay',categorySlug:'hardware'},'/products/custom-displays/hardware/x'],
  ]
  const base = new URL('https://easyshowtech.com')
  for (const [product,route] of rows) {
    assert.equal(productDetailPath(product),route)
    for (const locale of ['en','es','fr','de','it']) {
      const expected = (locale==='en'?'':'/'+locale)+route+'/'
      assert.equal(productPagePath(product,locale),expected)
      assert.equal(cataloguePagePath(expected,locale),expected)
      assert.equal(productCanonicalUrl(product,locale,base),base.origin+expected)
      assert.equal(productCanonicalUrl(product,locale,base,base.origin+expected.slice(0,-1)+'?utm=example'),base.origin+expected)
    }
  }
  assert.equal(productCanonicalUrl({slug:'x'},'en',base,'https://example.com/page'),'https://example.com/page')
})
test('SEO verification rejects redirected canonical, duplicate/incorrect alternates, social URLs and structured data drift', async () => {
  const {verifyProductSeoMarkup} = await import('./deployment.mjs')
  const path = '/fr/products/hardware/frames/a/'
  const html = seoPdp(path)
  assert.doesNotThrow(()=>verifyProductSeoMarkup(html,path))
  assert.throws(()=>verifyProductSeoMarkup(html.replace('href="https://easyshowtech.com'+path+'"','href="https://easyshowtech.com'+path.slice(0,-1)+'"'),path), /canonical/)
  assert.throws(()=>verifyProductSeoMarkup(html.replace('hreflang="es"','hreflang="en"'),path), /hreflang/)
  assert.throws(()=>verifyProductSeoMarkup(html.replace('property="og:url" content="https://easyshowtech.com'+path+'"','property="og:url" content="https://wrong.example/"'),path), /og:url/)
  assert.throws(()=>verifyProductSeoMarkup(html.replace('"url":"https://easyshowtech.com'+path+'"','"url":"https://easyshowtech.com/"'),path), /structured data/)
})
test('known internal PDP links preserve direct URLs and unrelated links or query strings', async () => {
  const {verifyProductNavigationMarkup} = await import('./deployment.mjs')
  const paths = ['/products/custom-flags/example/']
  assert.doesNotThrow(()=>verifyProductNavigationMarkup('<a href="/fr/products/custom-flags/example/?variant=ES-1">Example</a><a href="/contact">Quote</a>', '/products/', paths))
  assert.throws(()=>verifyProductNavigationMarkup('<a class="card__link" href="/fr/products/custom-flags/example">Example</a>', '/products/', paths), /Internal product link/)
})
test('release validation detects a stale PDP even if deployment.json is current, old branding and duplicate detail sections', async () => {
  const {verifyProductReleaseMarkup} = await import('./deployment.mjs')
  assert.doesNotThrow(() => verifyProductReleaseMarkup(releasedPdp+'<script>"Coral confirms final compatibility before quotation."</script>', '/products/new/', productRelease))
  for (const [html, error] of [
    [releasedPdp.replace(sha, 'b'.repeat(40)), /stale or missing release/],
    [releasedPdp.replace('data-product-release', 'data-other'), /stale or missing release/],
    [releasedPdp+'<p>Coral confirms final compatibility before quotation.</p>', /retired brand/],
    [releasedPdp+'<p>Coral confirme la compatibilité finale avant le devis.</p>', /retired brand/],
    [releasedPdp+'<img alt="CoralPilates">', /retired brand/],
    [releasedPdp+'<h3 class="specgroup__label">Materials</h3>', /duplicate specification headings/],
  ]) assert.throws(() => verifyProductReleaseMarkup(html, '/products/new/', productRelease), error)
})

test('build verification requires every intended product, including newly published accessories', async () => {
  const {verifyProductArtifact} = await import('./deployment.mjs')
  const {mkdtemp, mkdir, writeFile, rm} = await import('node:fs/promises')
  const {tmpdir} = await import('node:os')
  const {join} = await import('node:path')
  const root = await mkdtemp(join(tmpdir(), 'product-artifacts-'))
  try {
    const a = '/products/new-example/'
    const b = '/products/parts-accessories/tools/new-anchor-kit/'
    for (const path of [a,b]) await mkdir(join(root,path), {recursive:true})
    await writeFile(join(root,a,'index.html'), seoPdp(a))
    await assert.rejects(verifyProductArtifact({paths:[a,b],release:productRelease,root}), /missing from build/)
    await writeFile(join(root,b,'index.html'), '<section data-parts-product-detail>Old</section>')
    await assert.rejects(verifyProductArtifact({paths:[a,b],release:productRelease,root}), /standard RFQ/)
    await writeFile(join(root,b,'index.html'), seoPdp(b))
    await writeFile(join(root,'sitemap-index.xml'), '<loc>https://easyshowtech.com/sitemap-0.xml</loc>')
    await writeFile(join(root,'sitemap-0.xml'), '<loc>https://easyshowtech.com'+a+'</loc><loc>https://easyshowtech.com'+b+'</loc>')
    assert.equal(await verifyProductArtifact({paths:[a,b],release:productRelease,root}), 2)
    await writeFile(join(root,'sitemap-0.xml'), '<loc>https://easyshowtech.com'+a.slice(0,-1)+'</loc><loc>https://easyshowtech.com'+b+'</loc>')
    await assert.rejects(verifyProductArtifact({paths:[a,b],release:productRelease,root}), /redirecting product URL/)
    await assert.rejects(verifyProductArtifact({paths:[a],release:productRelease,root}), /changed during build/)
  } finally { await rm(root,{recursive:true,force:true}) }
})

test('release checks every published product in all supported locales, not only a parts sample', async () => {
  const {verifyProductPages} = await import('./deployment.mjs')
  const paths = ['/products/custom-flags/new/', '/products/parts-accessories/tools/anchor/', '/products/legacy/']
  const visited = []
  const origin = new URL('https://easyshowtech.com')
  const fetchFn = async url => {
    visited.push(url.pathname)
    return {status:200,text: async () => seoPdp(url.pathname)}
  }
  assert.equal(await verifyProductPages({origin,paths,release:productRelease,fetchFn}),15)
  assert.deepEqual(visited.sort(), paths.flatMap(path=>['','/es','/fr','/de','/it'].map(prefix=>prefix+path)).sort())
  await assert.rejects(verifyProductPages({origin,paths,release:productRelease,fetchFn:async url=>({
    status:200,text: async()=>url.pathname==='/it/products/parts-accessories/tools/anchor/'?seoPdp(url.pathname).replace('data-product-release','data-other'):seoPdp(url.pathname),
  })}), /stale or missing release identity/)
})

test('legacy erroneous lead times are never displayed as materials or unitless quantities; real timings unchanged', async () => {
  const {productLeadTimeForDisplay}=await import('../src/lib/productPresentation.ts')
  for (const product of [
    {sku:'ES-STL-20X30',productionLeadTime:'Galvanized steel;850D PVC'},
    {sku:'ES-CHR-ALU-BK',productionLeadTime:'Aluminum alloy;Polyester fabric'},
    {sku:'ES-BD-10X10',productionLeadTime:'200'},
    {sku:'ES-FLG-TD-L',productionLeadTime:'100'},
    {sku:'ES-SGN-AC-4X8',productionLeadTime:'50'},
  ]) assert.equal(productLeadTimeForDisplay(product),'Confirmed at quotation')
  assert.equal(productLeadTimeForDisplay({sku:'ES-STL-20X30',productionLeadTime:'15-21 days'}),'15-21 days')
  assert.equal(productLeadTimeForDisplay({productionLeadTime:'Confirm after artwork approval and order details'}),'Confirm after artwork approval and order details')
  assert.equal(productLeadTimeForDisplay({productionLeadTime:''}),null)
  assert.equal(productLeadTimeForDisplay({productionLeadTime:'200'},()=> 'localized'),'localized')
})
