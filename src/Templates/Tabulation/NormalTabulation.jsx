/**
 * Tabulation Template: Normal (Alias to Standard Tabulation)
 */
import StandardTabulationTemplate, {
  StandardTabulationTemplate as NormalTabulationTemplate,
  templateMeta as standardMeta,
} from "./Standard";

export const templateMeta = {
  ...standardMeta,
  id: "tabulation_normal",
  label: "Normal Tabulation",
};

export { NormalTabulationTemplate };
export default NormalTabulationTemplate;
