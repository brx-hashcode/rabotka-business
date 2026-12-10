/**
 * The drawing an offer's card shows when the offer has no photo of its own:
 * one per family of métiers, in public/illustrations/trades (unDraw, free
 * licence, no credit needed), with a dark copy. A métier added later, or
 * « Autre », gets the general drawing until it is placed in a family here.
 */
export const TRADE_FAMILIES = {
  building: [
    "maconnerie",
    "electricite",
    "plomberie",
    "menuiserie",
    "peinture-decoration",
    "carrelage-revetement",
    "soudure-ferronnerie",
    "toiture-couverture",
    "vitrage-vitrerie",
    "serrurerie",
    "climatisation-ventilation",
    "demolition-terrassement",
    "montage-meubles",
    "charpenterie",
    "ferraillage",
    "etancheite-impermeabilisation",
  ],
  repair: ["mecanique-automobile", "reparation-motos", "vulcanisation", "reparation-electromenager", "reparation-meubles"],
  transport: ["demenagement", "manutention", "livraison-courses", "transport-conduite", "preparation-commandes", "moto-taxi", "transport-commun-informel"],
  cleaning: ["nettoyage", "nettoyage-vitres", "blanchisserie-repassage", "desinsectisation-deratisation", "femme-de-menage"],
  cooking: ["cuisine-restauration", "traiteur-evenementiel", "patisserie-boulangerie", "cuisiniere-domicile"],
  care: ["aide-domicile", "garde-enfants", "soins-domicile", "nourrice"],
  teaching: ["cours-particuliers"],
  beauty: ["coiffure", "barbier", "esthetique-beaute", "massage-bien-etre"],
  crafts: ["couture-retouche", "tapisserie-rembourrage", "cordonnerie", "forgeron", "poterie-ceramique", "vannerie-tissage", "teinturerie"],
  retail: [
    "merchandising-commerce",
    "vente-ambulante",
    "boucherie-vente-viande",
    "poissonnerie",
    "vente-fruits-legumes",
    "vente-pain-beignets",
    "credit-telephonique-mobile-money",
  ],
  farming: ["jardinage-espaces-verts", "agriculture-maraichage", "peche", "maraichage-urbain", "elevage-volailles"],
  security: ["gardiennage-securite"],
  office: ["administratif-secretariat", "comptabilite-finance"],
  legal: ["conseil-juridique"],
  it: ["informatique-developpement", "maintenance-informatique", "technicien-reseaux-telecoms", "reparation-informatique"],
  photo: ["photo-impression"],
} as const;

export type TradeFamily = keyof typeof TRADE_FAMILIES;

const FAMILY_OF = new Map<string, TradeFamily>(
  (Object.entries(TRADE_FAMILIES) as [TradeFamily, readonly string[]][]).flatMap(([family, slugs]) =>
    slugs.map((slug) => [slug, family] as const),
  ),
);

/** The drawing for a métier, light and dark; the general one when it has no family. */
export function tradeIllustration(slug: string | null | undefined): { light: string; dark: string } {
  const family = slug ? FAMILY_OF.get(slug) : undefined;
  if (!family) return { light: "/illustrations/job-offers.svg", dark: "/illustrations/job-offers-dark.svg" };
  return { light: `/illustrations/trades/${family}.svg`, dark: `/illustrations/trades/${family}-dark.svg` };
}
