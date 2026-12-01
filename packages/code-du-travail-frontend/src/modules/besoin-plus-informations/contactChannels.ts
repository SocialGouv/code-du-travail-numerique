// Moyens de contact proposés à l'écran « Choisir votre moyen de contact »
// (issue #7480). Le canal « Formulaire et courriel » de la maquette n'est pas
// livré dans cette itération : l'ajouter reviendra à ajouter une entrée ici et
// sa branche dans le parcours.
export type ChannelKey = "telephone" | "rdv";

export type ContactChannel = {
  key: ChannelKey;
  label: string;
};

export const CONTACT_CHANNELS: ContactChannel[] = [
  { key: "telephone", label: "Téléphone" },
  { key: "rdv", label: "Rendez-vous sur place" },
];

// Erreur affichée quand l'usager valide sans avoir choisi de moyen de contact.
// Même parti pris qu'à l'écran thème : « Suivant » reste actionnable.
export const MISSING_CHANNEL_ERROR =
  "Sélectionnez un moyen de contact pour continuer.";

// Aide au choix du canal, reprise de la maquette sans la ligne sur le
// formulaire (canal non livré).
export const CHANNEL_HELP_TITLE = "Comment choisir le moyen de contact ?";
export const CHANNEL_HELP_ITEMS = [
  "Le téléphone permet de répondre aux situations courantes ne nécessitant pas d'analyser dans le détail votre situation.",
  "Les rendez-vous sur place sont à privilégier pour les dossiers complexes nécessitant des échanges.",
];
export const CHANNEL_HELP_FOOTER =
  "Dans tous les cas, munissez-vous de vos documents (contrat de travail, bulletin de salaire, etc.).";

export type Departement = {
  code: string;
  name: string;
  // Page de prise de rendez-vous du département sur RDV Service Public. Un
  // département sans URL est fermé : il n'apparaît pas dans la liste de
  // l'étape 3. Renseigner l'URL suffit à l'ouvrir.
  url?: string;
};

export type RdvRegion = {
  key: string;
  label: string;
  // Une région est ouverte dès qu'au moins un de ses départements l'est : elle
  // apparaît alors dans le message de l'étape 2.
  departements: Departement[];
};

// Régions dont les services de renseignement en droit du travail proposent la
// prise de rendez-vous sur place. Piloté par la donnée : ouvrir un
// département = renseigner son URL (issue #7480). Auvergne-Rhône-Alpes et
// Normandie restent fermées tant que leurs URL ne sont pas fournies.
export const RDV_REGIONS: RdvRegion[] = [
  {
    key: "auvergne-rhone-alpes",
    label: "Auvergne-Rhône-Alpes",
    departements: [
      { code: "01", name: "Ain" },
      { code: "03", name: "Allier" },
      { code: "07", name: "Ardèche" },
      { code: "15", name: "Cantal" },
      { code: "26", name: "Drôme" },
      { code: "38", name: "Isère" },
      { code: "42", name: "Loire" },
      { code: "43", name: "Haute-Loire" },
      { code: "63", name: "Puy-de-Dôme" },
      { code: "69", name: "Rhône" },
      { code: "73", name: "Savoie" },
      { code: "74", name: "Haute-Savoie" },
    ],
  },
  {
    key: "bourgogne-franche-comte",
    label: "Bourgogne-Franche-Comté",
    departements: [
      {
        code: "21",
        name: "Côte-d'Or",
        url: "https://rdv.numerique.gouv.fr/org/3jDFe9/ddets-cote-d-or",
      },
      {
        code: "25",
        name: "Doubs",
        url: "https://rdv.numerique.gouv.fr/org/6iNyut/direction-departementale-de-l-emploi-du-travail-des-solidarites-et-de-la-protecti",
      },
      {
        code: "39",
        name: "Jura",
        url: "https://rdv.numerique.gouv.fr/org/nLGuXR/ddetspp-du-jura",
      },
      {
        code: "58",
        name: "Nièvre",
        url: "https://rdv.numerique.gouv.fr/org/c8PYP3/ddetspp-de-la-nievre",
      },
      {
        code: "70",
        name: "Haute-Saône",
        url: "https://rdv.numerique.gouv.fr/org/E96swZ/ddetspp-de-haute-saone",
      },
      {
        code: "71",
        name: "Saône-et-Loire",
        url: "https://rdv.numerique.gouv.fr/org/dYgbrw/ddets-saone-et-loire",
      },
      {
        code: "89",
        name: "Yonne",
        url: "https://rdv.numerique.gouv.fr/org/yCZSeU/ddetspp-de-l-yonne",
      },
      {
        code: "90",
        name: "Territoire de Belfort",
        url: "https://rdv.numerique.gouv.fr/org/1XAxZM/ddetspp-du-territoire-de-belfort-belfort-montbeliard",
      },
    ],
  },
  {
    key: "corse",
    label: "Corse",
    departements: [
      {
        code: "2A",
        name: "Corse-du-Sud",
        url: "https://rdv.numerique.gouv.fr/org/sv8bdk/ddets-pp-corse-du-sud",
      },
      {
        code: "2B",
        name: "Haute-Corse",
        url: "https://rdv.anct.gouv.fr/org/FoXZ2b/ddets-pp-haute-corse",
      },
    ],
  },
  {
    key: "normandie",
    label: "Normandie",
    departements: [
      { code: "14", name: "Calvados" },
      { code: "27", name: "Eure" },
      { code: "50", name: "Manche" },
      { code: "61", name: "Orne" },
      { code: "76", name: "Seine-Maritime" },
    ],
  },
];

export type OpenDepartement = Departement & { url: string };

const isOpenDepartement = (
  departement: Departement
): departement is OpenDepartement => departement.url !== undefined;

export const getOpenRdvRegions = (
  regions: RdvRegion[] = RDV_REGIONS
): RdvRegion[] =>
  regions.filter((region) => region.departements.some(isOpenDepartement));

// Départements proposés à l'étape « Prendre rendez-vous » : uniquement ceux
// dotés d'une URL, triés par code (« 2A » et « 2B » se rangent après « 27 » et
// avant « 38 » avec un tri alphabétique, ce qui est l'ordre attendu).
export const getOpenDepartements = (
  regions: RdvRegion[] = RDV_REGIONS
): OpenDepartement[] =>
  regions
    .flatMap((region) => region.departements)
    .filter(isOpenDepartement)
    .sort((a, b) => a.code.localeCompare(b.code));

export const getOpenDepartement = (
  code: string,
  regions: RdvRegion[] = RDV_REGIONS
): OpenDepartement | undefined =>
  getOpenDepartements(regions).find((departement) => departement.code === code);

// Libellé « 01 - Ain » des options de la liste des départements.
export const formatDepartement = ({ code, name }: Departement) =>
  `${code} - ${name}`;

// Liste « A, B, C et D » pour le message des régions ouvertes.
export const formatRegionList = (regions: RdvRegion[]) => {
  const labels = regions.map((region) => region.label);
  if (labels.length <= 1) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} et ${labels[labels.length - 1]}`;
};

export const MISSING_DEPARTEMENT_ERROR =
  "Sélectionnez un département pour continuer.";

export const RDV_REDIRECT_MESSAGE =
  "Vous allez être dirigé vers le site de prise de rendez-vous de votre région.";
