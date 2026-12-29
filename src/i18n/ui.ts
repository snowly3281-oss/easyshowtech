import type {Locale} from "./config";

export type UiKey =
  | "home"
  | "products"
  | "allProducts"
  | "customDisplays"
  | "hardwareFrames"
  | "bySeries"
  | "byService"
  | "tabProductsCatalog"
  | "tabPrintingService"
  | "tabPartsAccessories"
  | "partsAccessories"
  | "allPartsAccessories"
  | "partsSprings"
  | "partsUpholstery"
  | "partsCablesRopes"
  | "partsFootbarsHardware"
  | "partsTrainingAccessories"
  | "partsPageIntro"
  | "partsEmptyTitle"
  | "partsEmptyDescription"
  | "askPartsQuote"
  | "solutions"
  | "company"
  | "resources"
  | "contact"
  | "getQuote"
  | "about"
  | "factory"
  | "oemServices"
  | "privacy"
  | "terms"
  | "footerTagline"
  | "catalogIntro"
  | "filters"
  | "resetAll"
  | "clearAllFilters"
  | "priceRange"
  | "minimum"
  | "maximum"
  | "minimumPrice"
  | "maximumPrice"
  | "sort"
  | "featured"
  | "priceLowHigh"
  | "priceHighLow"
  | "resultSingle"
  | "resultPlural"
  | "zeroProducts"
  | "noProductsMatch"
  | "pagination"
  | "breadcrumb"
  | "cantFindSpec"
  | "buildToOrder"
  | "requestCustomQuote"
  | "seriesSuffix"
  | "seriesLabel"
  | "priceOnRequest"
  | "availableSizes"
  | "viewDetails"
  | "addToRfq"
  | "addProductToRfq"
  | "addedProductToRfq"
  | "brand";

const english: Record<UiKey, string> = {
  home: "Home",
  products: "Products",
  allProducts: "All products",
  customDisplays: "Custom Displays",
  hardwareFrames: "Hardware & Frames",
  bySeries: "Products catalog",
  byService: "Printing Services",
  tabProductsCatalog: "Products catalog",
  tabPrintingService: "Printing Service",
  tabPartsAccessories: "Parts & accessories",
  partsAccessories: "Parts & accessories",
  allPartsAccessories: "All parts & accessories",
  partsSprings: "Springs",
  partsUpholstery: "Upholstery",
  partsCablesRopes: "Cables & ropes",
  partsFootbarsHardware: "Footbars & hardware",
  partsTrainingAccessories: "Boxes & mats",
  partsPageIntro:
    "Accessories and replacement parts for supported EasyShow equipment. Confirm compatibility with our team before ordering.",
  partsEmptyTitle: "Parts catalog in preparation",
  partsEmptyDescription:
    "We are adding approved accessories and replacement parts. Send the model and SKU you need and our team will confirm availability.",
  askPartsQuote: "Ask about a part",
  solutions: "Solutions",
  company: "Company",
  resources: "Resources",
  contact: "Contact",
  getQuote: "Get a quote",
  about: "About",
  factory: "Our factory",
  oemServices: "OEM services",
  privacy: "Privacy",
  terms: "Terms",
  footerTagline:
    "Custom Display Systems for Events, Retail & Promotions",
  catalogIntro:
    "Browse factory-direct Custom Displays built to spec, with clear categories, product series and printing services.",
  filters: "Filters",
  resetAll: "Reset all",
  clearAllFilters: "Clear all active filters",
  priceRange: "Price range",
  minimum: "Min",
  maximum: "Max",
  minimumPrice: "Minimum price",
  maximumPrice: "Maximum price",
  sort: "Sort",
  featured: "Featured",
  priceLowHigh: "Price: low to high",
  priceHighLow: "Price: high to low",
  resultSingle: "Showing {shown} of {total} product",
  resultPlural: "Showing {shown} of {total} products",
  zeroProducts: "0 products",
  noProductsMatch: "No products match these filters.",
  pagination: "Pagination",
  breadcrumb: "Breadcrumb",
  cantFindSpec: "Can't find your exact spec?",
  buildToOrder:
    "We build to order — tell us your dimensions, materials and quantities.",
  requestCustomQuote: "Request a custom quote",
  seriesSuffix: "series",
  seriesLabel: "{series} series",
  priceOnRequest: "Price on request",
  availableSizes: "Available sizes",
  viewDetails: "View details",
  addToRfq: "Add to RFQ",
  addProductToRfq: "Add {product} to RFQ",
  addedProductToRfq: "{product} added to RFQ",
  brand: "EasyShow",
};

const translations: Record<Exclude<Locale, "en">, Record<UiKey, string>> = {
  es: {
    brand: "EasyShow",
    home: "Inicio",
    products: "Productos",
    allProducts: "Todos los productos",
    customDisplays: "Displays personalizados",
    hardwareFrames: "Estructuras y marcos",
    bySeries: "Catálogo de productos",
    byService: "Por servicio",
    tabProductsCatalog: "Catálogo de productos",
    tabPrintingService: "Servicio de impresión",
    tabPartsAccessories: "Piezas y accesorios",
    partsAccessories: "Piezas y accesorios",
    allPartsAccessories: "Todas las piezas y accesorios",
    partsSprings: "Muelles",
    partsUpholstery: "Tapicería",
    partsCablesRopes: "Cables y cuerdas",
    partsFootbarsHardware: "Barras de pies y herrajes",
    partsTrainingAccessories: "Cajas y colchonetas",
    partsPageIntro:
      "Accesorios y piezas de repuesto para equipos EasyShow compatibles. Confirme la compatibilidad con nuestro equipo antes de realizar el pedido.",
    partsEmptyTitle: "Catálogo de piezas en preparación",
    partsEmptyDescription:
      "Estamos añadiendo accesorios y repuestos aprobados. Envíenos el modelo y el SKU que necesita y nuestro equipo confirmará la disponibilidad.",
    askPartsQuote: "Consultar una pieza",
    solutions: "Soluciones",
    company: "Empresa",
    resources: "Recursos",
    contact: "Contacto",
    getQuote: "Solicitar presupuesto",
    about: "Quiénes somos",
    factory: "Nuestra fábrica",
    oemServices: "Servicios OEM",
    privacy: "Privacidad",
    terms: "Términos",
    footerTagline:
      "Sistemas de exhibición personalizados para eventos, comercio minorista y promociones",
    catalogIntro:
      "Explora displays personalizados de fábrica, hechos según tus especificaciones, por categoría, serie y servicio de impresión.",
    filters: "Filtros",
    resetAll: "Restablecer",
    clearAllFilters: "Borrar todos los filtros activos",
    priceRange: "Rango de precios",
    minimum: "Mín.",
    maximum: "Máx.",
    minimumPrice: "Precio mínimo",
    maximumPrice: "Precio máximo",
    sort: "Ordenar",
    featured: "Destacados",
    priceLowHigh: "Precio: de menor a mayor",
    priceHighLow: "Precio: de mayor a menor",
    resultSingle: "Mostrando {shown} de {total} producto",
    resultPlural: "Mostrando {shown} de {total} productos",
    zeroProducts: "0 productos",
    noProductsMatch: "Ningún producto coincide con estos filtros.",
    pagination: "Paginación",
    breadcrumb: "Ruta de navegación",
    cantFindSpec: "¿No encuentra la especificación exacta?",
    buildToOrder:
      "Fabricamos bajo pedido. Indíquenos dimensiones, materiales y cantidades.",
    requestCustomQuote: "Solicitar un presupuesto personalizado",
    seriesSuffix: "serie",
    seriesLabel: "Serie {series}",
    priceOnRequest: "Precio bajo consulta",
    availableSizes: "Tamaños disponibles",
    viewDetails: "Ver detalles",
    addToRfq: "Añadir a la solicitud",
    addProductToRfq: "Añadir {product} a la solicitud",
    addedProductToRfq: "{product} añadido a la solicitud",
  },
  fr: {
    brand: "EasyShow",
    home: "Accueil",
    products: "Produits",
    allProducts: "Tous les produits",
    customDisplays: "Displays personnalisés",
    hardwareFrames: "Matériel et structures",
    bySeries: "Catalogue produits",
    byService: "Par service",
    tabProductsCatalog: "Catalogue produits",
    tabPrintingService: "Service d'impression",
    tabPartsAccessories: "Pièces et accessoires",
    partsAccessories: "Pièces et accessoires",
    allPartsAccessories: "Toutes les pièces et accessoires",
    partsSprings: "Ressorts",
    partsUpholstery: "Revêtement",
    partsCablesRopes: "Câbles et cordes",
    partsFootbarsHardware: "Barres de pied et quincaillerie",
    partsTrainingAccessories: "Boîtes et tapis",
    partsPageIntro:
      "Accessoires et pièces de rechange pour les équipements EasyShow compatibles. Confirmez la compatibilité avec notre équipe avant de commander.",
    partsEmptyTitle: "Catalogue de pièces en préparation",
    partsEmptyDescription:
      "Nous ajoutons des accessoires et pièces de rechange approuvés. Envoyez-nous le modèle et le SKU recherchés afin que notre équipe confirme la disponibilité.",
    askPartsQuote: "Demander une pièce",
    solutions: "Solutions",
    company: "Entreprise",
    resources: "Ressources",
    contact: "Contact",
    getQuote: "Demander un devis",
    about: "À propos",
    factory: "Notre usine",
    oemServices: "Services OEM",
    privacy: "Confidentialité",
    terms: "Conditions",
    footerTagline:
      "Systèmes d’exposition personnalisés pour événements, commerce de détail et promotions",
    catalogIntro:
      "Découvrez nos systèmes d’exposition personnalisés, fabriqués selon vos spécifications, par catégorie, série et service d’impression.",
    filters: "Filtres",
    resetAll: "Réinitialiser",
    clearAllFilters: "Effacer tous les filtres actifs",
    priceRange: "Fourchette de prix",
    minimum: "Min.",
    maximum: "Max.",
    minimumPrice: "Prix minimum",
    maximumPrice: "Prix maximum",
    sort: "Trier",
    featured: "Sélection",
    priceLowHigh: "Prix : croissant",
    priceHighLow: "Prix : décroissant",
    resultSingle: "{shown} produit affiché sur {total}",
    resultPlural: "{shown} produits affichés sur {total}",
    zeroProducts: "0 produit",
    noProductsMatch: "Aucun produit ne correspond à ces filtres.",
    pagination: "Pagination",
    breadcrumb: "Fil d’Ariane",
    cantFindSpec: "Vous ne trouvez pas la configuration exacte ?",
    buildToOrder:
      "Nous fabriquons à la demande — indiquez-nous vos dimensions, matériaux et quantités.",
    requestCustomQuote: "Demander un devis personnalisé",
    seriesSuffix: "série",
    seriesLabel: "Série {series}",
    priceOnRequest: "Prix sur demande",
    availableSizes: "Tailles disponibles",
    viewDetails: "Voir les détails",
    addToRfq: "Ajouter à la demande",
    addProductToRfq: "Ajouter {product} à la demande",
    addedProductToRfq: "{product} ajouté à la demande",
  },
  de: {
    brand: "EasyShow",
    home: "Startseite",
    products: "Produkte",
    allProducts: "Alle Produkte",
    customDisplays: "Individuelle Displays",
    hardwareFrames: "Hardware und Rahmen",
    bySeries: "Produktkatalog",
    byService: "Nach Dienstleistung",
    tabProductsCatalog: "Produktkatalog",
    tabPrintingService: "Druckservice",
    tabPartsAccessories: "Teile und Zubehör",
    partsAccessories: "Teile und Zubehör",
    allPartsAccessories: "Alle Teile und Zubehör",
    partsSprings: "Federn",
    partsUpholstery: "Polsterung",
    partsCablesRopes: "Kabel und Seile",
    partsFootbarsHardware: "Fußstangen und Beschläge",
    partsTrainingAccessories: "Boxen und Matten",
    partsPageIntro:
      "Zubehör und Ersatzteile für kompatible EasyShow Geräte. Bitte bestätigen Sie die Kompatibilität vor der Bestellung mit unserem Team.",
    partsEmptyTitle: "Teilekatalog in Vorbereitung",
    partsEmptyDescription:
      "Wir ergänzen derzeit freigegebenes Zubehör und Ersatzteile. Senden Sie uns das benötigte Modell und die SKU, damit unser Team die Verfügbarkeit bestätigen kann.",
    askPartsQuote: "Teil anfragen",
    solutions: "Lösungen",
    company: "Unternehmen",
    resources: "Ratgeber",
    contact: "Kontakt",
    getQuote: "Angebot anfordern",
    about: "Über uns",
    factory: "Unsere Fabrik",
    oemServices: "OEM-Services",
    privacy: "Datenschutz",
    terms: "Bedingungen",
    footerTagline:
      "Individuelle Displaysysteme für Events, Einzelhandel und Promotionen",
    catalogIntro:
      "Entdecken Sie individuell gefertigte Displays direkt ab Werk, nach Kategorien, Serien und Druckservices.",
    filters: "Filter",
    resetAll: "Zurücksetzen",
    clearAllFilters: "Alle aktiven Filter löschen",
    priceRange: "Preisspanne",
    minimum: "Min.",
    maximum: "Max.",
    minimumPrice: "Mindestpreis",
    maximumPrice: "Höchstpreis",
    sort: "Sortieren",
    featured: "Empfohlen",
    priceLowHigh: "Preis: aufsteigend",
    priceHighLow: "Preis: absteigend",
    resultSingle: "{shown} von {total} Produkt angezeigt",
    resultPlural: "{shown} von {total} Produkten angezeigt",
    zeroProducts: "0 Produkte",
    noProductsMatch: "Keine Produkte entsprechen diesen Filtern.",
    pagination: "Seitennavigation",
    breadcrumb: "Brotkrümelnavigation",
    cantFindSpec: "Nicht die passende Spezifikation gefunden?",
    buildToOrder:
      "Wir fertigen auf Bestellung — nennen Sie uns Maße, Materialien und Mengen.",
    requestCustomQuote: "Individuelles Angebot anfordern",
    seriesSuffix: "Serie",
    seriesLabel: "Serie {series}",
    priceOnRequest: "Preis auf Anfrage",
    availableSizes: "Verfügbare Größen",
    viewDetails: "Details ansehen",
    addToRfq: "Zur Anfrage hinzufügen",
    addProductToRfq: "{product} zur Anfrage hinzufügen",
    addedProductToRfq: "{product} zur Anfrage hinzugefügt",
  },
  it: {
    brand: "EasyShow",
    home: "Home",
    products: "Prodotti",
    allProducts: "Tutti i prodotti",
    customDisplays: "Display personalizzati",
    hardwareFrames: "Strutture e telai",
    bySeries: "Catalogo prodotti",
    byService: "Per servizio",
    tabProductsCatalog: "Catalogo prodotti",
    tabPrintingService: "Servizio di stampa",
    tabPartsAccessories: "Ricambi e accessori",
    partsAccessories: "Ricambi e accessori",
    allPartsAccessories: "Tutti i ricambi e accessori",
    partsSprings: "Molle",
    partsUpholstery: "Rivestimenti",
    partsCablesRopes: "Cavi e corde",
    partsFootbarsHardware: "Barre poggiapiedi e ferramenta",
    partsTrainingAccessories: "Box e tappetini",
    partsPageIntro:
      "Accessori e ricambi per attrezzature EasyShow compatibili. Conferma la compatibilità con il nostro team prima di ordinare.",
    partsEmptyTitle: "Catalogo ricambi in preparazione",
    partsEmptyDescription:
      "Stiamo aggiungendo accessori e ricambi approvati. Inviaci il modello e lo SKU di cui hai bisogno e il nostro team confermerà la disponibilità.",
    askPartsQuote: "Richiedi un ricambio",
    solutions: "Soluzioni",
    company: "Azienda",
    resources: "Risorse",
    contact: "Contatti",
    getQuote: "Richiedi un preventivo",
    about: "Chi siamo",
    factory: "La nostra fabbrica",
    oemServices: "Servizi OEM",
    privacy: "Privacy",
    terms: "Termini",
    footerTagline:
      "Sistemi espositivi personalizzati per eventi, retail e promozioni",
    catalogIntro:
      "Esplora display personalizzati forniti direttamente dalla fabbrica, realizzati su specifica e organizzati per categoria, serie e servizio di stampa.",
    filters: "Filtri",
    resetAll: "Reimposta",
    clearAllFilters: "Cancella tutti i filtri attivi",
    priceRange: "Fascia di prezzo",
    minimum: "Min.",
    maximum: "Max.",
    minimumPrice: "Prezzo minimo",
    maximumPrice: "Prezzo massimo",
    sort: "Ordina",
    featured: "In evidenza",
    priceLowHigh: "Prezzo: dal più basso",
    priceHighLow: "Prezzo: dal più alto",
    resultSingle: "Visualizzato {shown} prodotto su {total}",
    resultPlural: "Visualizzati {shown} prodotti su {total}",
    zeroProducts: "0 prodotti",
    noProductsMatch: "Nessun prodotto corrisponde a questi filtri.",
    pagination: "Paginazione",
    breadcrumb: "Percorso di navigazione",
    cantFindSpec: "Non trovi la specifica esatta?",
    buildToOrder:
      "Produciamo su ordinazione — indicaci dimensioni, materiali e quantità.",
    requestCustomQuote: "Richiedi un preventivo personalizzato",
    seriesSuffix: "serie",
    seriesLabel: "Serie {series}",
    priceOnRequest: "Prezzo su richiesta",
    availableSizes: "Dimensioni disponibili",
    viewDetails: "Vedi dettagli",
    addToRfq: "Aggiungi alla richiesta",
    addProductToRfq: "Aggiungi {product} alla richiesta",
    addedProductToRfq: "{product} aggiunto alla richiesta",
  },
};

export function ui(locale: Locale, key: UiKey): string {
  return locale === "en" ? english[key] : translations[locale][key];
}

export function uiFormat(
  locale: Locale,
  key: UiKey,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    ui(locale, key),
  );
}
