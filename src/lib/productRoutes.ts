export type ProductRouteFields = {
  slug?: string | null
  productType?: string | null
  categorySlug?: string | null
  productCategorySlug?: string | null
}

export function productDetailPath(product: ProductRouteFields): string {
  const slug = product.slug
  const categorySlug = product.categorySlug ?? product.productCategorySlug
  if (!slug) return '/products'
  if (product.productType === 'customDisplay' && categorySlug && isReservedCustomCategorySlug(categorySlug)) {
    return `/products/custom-displays/${categorySlug}/${slug}`
  }
  if (product.productType === 'customDisplay' && categorySlug) {
    return `/products/${categorySlug}/${slug}`
  }
  if (product.productType === 'hardware' && categorySlug) {
    return `/products/hardware/${categorySlug}/${slug}`
  }
  if (product.productType === 'partAccessory' && categorySlug) {
    return `/products/parts-accessories/${categorySlug}/${slug}`
  }
  return `/products/${slug}`
}

// Published HTML pages use the trailing-slash URL. Keep route identities
// (productDetailPath) separate from public navigation and SEO URLs.
export function cataloguePagePath(pathname: string, locale = 'en'): string {
  const parts = pathname.split('/').filter(Boolean)
  if (['en', 'es', 'fr', 'de', 'it'].includes(parts[0])) parts.shift()
  if (locale !== 'en') parts.unshift(locale)
  return parts.length ? `/${parts.join('/')}/` : '/'
}

export function productPagePath(product: ProductRouteFields, locale = 'en'): string {
  return cataloguePagePath(productDetailPath(product), locale)
}

export function productCanonicalUrl(product: ProductRouteFields, locale: string, base: URL, override?: string | null): string {
  const canonical = new URL(productPagePath(product, locale), base)
  // Respect deliberate CMS overrides to a different page; normalize only an
  // override referring to this same route. The release check flags conflicting
  // active-product SEO signals for review rather than silently changing them.
  if (override) {
    const authored = new URL(override, base)
    if (authored.origin !== canonical.origin ||
        authored.pathname.replace(/\/$/, '') !== canonical.pathname.replace(/\/$/, '')) return authored.toString()
  }
  return canonical.toString()
}

export function productCategoryPath(category: {
  slug?: string | null
  productType?: string | null
  rootSlugAvailable?: boolean | null
}): string {
  if (!category.slug) return '/products'
  if (category.productType === 'hardware') return `/products/hardware/${category.slug}`
  if (category.productType === 'partAccessory') return `/products/parts-accessories/${category.slug}`
  return category.rootSlugAvailable === false || isReservedCustomCategorySlug(category.slug)
    ? `/products/custom-displays/${category.slug}`
    : `/products/${category.slug}`
}

function isReservedCustomCategorySlug(slug: string): boolean {
  return ['hardware', 'parts-accessories', 'parts', 'custom-displays'].includes(slug)
}
