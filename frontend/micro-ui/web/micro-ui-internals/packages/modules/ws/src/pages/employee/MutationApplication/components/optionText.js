/* These option texts are also saved with the application, so they stay as they are; only what is shown gets a code */
const OPTION_CODES = {
  Male: "COMMON_GENDER_MALE",
  Female: "COMMON_GENDER_FEMALE",
  "Transgender (Third Gender)": "WS_MUTATION_GENDER_OTHER",
  "Purchase of Property": "WS_MUTATION_REASON_SALE_PURCHASE",
  Inheritance: "WS_MUTATION_REASON_INHERITANCE",
  Will: "WS_MUTATION_REASON_WILL",
  "Devolution/Other": "WS_MUTATION_REASON_OTHER",
  "Blood Relation (Son / Daughter)": "WS_MUTATION_RELATION_BLOOD",
  "Legal Heir": "WS_MUTATION_RELATION_LEGAL_HEIR",
  Others: "WS_MUTATION_RELATION_OTHER",
  "Aadhaar Card": "OWNER_IDENTITYPROOF_AADHAAR",
  "PAN Card": "OWNER_IDENTITYPROOF_PAN",
  "Voter ID": "WS_MUTATION_DOC_VOTER_ID",
  "Driving Licence": "WS_MUTATION_DOC_DRIVING_LICENCE",
};

export const getOptionText = (t) => (text) => (OPTION_CODES[text] ? t(OPTION_CODES[text], text) : t(text));
