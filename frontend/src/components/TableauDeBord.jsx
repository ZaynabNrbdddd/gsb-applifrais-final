import { getVisiteur } from "../services/api";
import TableauComptable from "./TableauComptable";
import TableauVisiteur from "./TableauVisiteur";

// Une seule adresse /tableau-de-bord, deux écrans selon le rôle
export default function TableauDeBord() {
  return getVisiteur()?.role === "comptable" ? <TableauComptable /> : <TableauVisiteur />;
}
