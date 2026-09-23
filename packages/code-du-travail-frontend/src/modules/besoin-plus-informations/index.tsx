import { fr } from "@codegouvfr/react-dsfr";
import { Container } from "../layout/Container";
import { ContactJourney } from "./ContactJourney";

export const BesoinPlusInformations = () => (
  <Container>
    <h1 className={fr.cx("fr-mt-0")}>Contacter nos services en région</h1>
    <p className={fr.cx("fr-mt-6w", "fr-mb-6w", "fr-text--lg")}>
      Les services de renseignement en droit du travail en région informent et
      orientent les salariés et employeurs du secteur privé sur leurs questions
      en droit du travail.
    </p>
    <ContactJourney />
  </Container>
);
