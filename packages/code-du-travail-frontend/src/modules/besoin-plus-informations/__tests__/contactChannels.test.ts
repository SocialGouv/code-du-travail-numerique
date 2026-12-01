import {
  formatRegionList,
  getOpenDepartement,
  getOpenDepartements,
  getOpenRdvRegions,
  RDV_REGIONS,
  RdvRegion,
} from "../contactChannels";

// Un département sans URL est fermé, une région sans département ouvert aussi :
// le mécanisme qui permet d'ouvrir les départements au fil de l'eau, sans
// autre développement.
const regions: RdvRegion[] = [
  {
    key: "ouverte",
    label: "Ouverte",
    departements: [
      { code: "2A", name: "Corse-du-Sud", url: "https://example.org/2a" },
      { code: "27", name: "Eure", url: "https://example.org/27" },
      { code: "28", name: "Eure-et-Loir" },
    ],
  },
  {
    key: "fermee",
    label: "Fermée",
    departements: [{ code: "75", name: "Paris" }],
  },
  {
    key: "autre",
    label: "Autre",
    departements: [{ code: "01", name: "Ain", url: "https://example.org/01" }],
  },
];

describe("contactChannels", () => {
  it("ne retient que les régions ayant au moins un département ouvert", () => {
    expect(getOpenRdvRegions(regions).map((r) => r.key)).toEqual([
      "ouverte",
      "autre",
    ]);
  });

  it("liste les départements dotés d'une URL, triés par code", () => {
    expect(getOpenDepartements(regions).map((d) => d.code)).toEqual([
      "01",
      "27",
      "2A",
    ]);
  });

  it("retrouve l'URL d'un département ouvert, et rien pour un département fermé", () => {
    expect(getOpenDepartement("2A", regions)?.url).toBe(
      "https://example.org/2a"
    );
    expect(getOpenDepartement("28", regions)).toBeUndefined();
    expect(getOpenDepartement("75", regions)).toBeUndefined();
    expect(getOpenDepartement("99", regions)).toBeUndefined();
  });

  it("formate la liste des régions en français", () => {
    expect(formatRegionList([])).toBe("");
    expect(formatRegionList([regions[0]])).toBe("Ouverte");
    expect(formatRegionList([regions[0], regions[2]])).toBe("Ouverte et Autre");
    expect(formatRegionList(regions)).toBe("Ouverte, Fermée et Autre");
  });

  it("couvre les 4 régions pilotes avec des codes uniques", () => {
    expect(RDV_REGIONS.map((r) => r.label)).toEqual([
      "Auvergne-Rhône-Alpes",
      "Bourgogne-Franche-Comté",
      "Corse",
      "Normandie",
    ]);

    const codes = RDV_REGIONS.flatMap((r) => r.departements.map((d) => d.code));
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toHaveLength(27);
  });

  it("ouvre la Bourgogne-Franche-Comté et la Corse avec des URL RDV Service Public", () => {
    expect(getOpenRdvRegions().map((r) => r.label)).toEqual([
      "Bourgogne-Franche-Comté",
      "Corse",
    ]);
    const open = getOpenDepartements();
    expect(open.map((d) => d.code)).toEqual([
      "21",
      "25",
      "2A",
      "2B",
      "39",
      "58",
      "70",
      "71",
      "89",
      "90",
    ]);
    open.forEach((d) =>
      expect(d.url).toMatch(/^https:\/\/rdv\.(numerique|anct)\.gouv\.fr\/org\//)
    );
  });
});
