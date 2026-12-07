import raw from "../../content/glossary.json";

export interface GlossaryEntry {
  term: string;
  def: string;
  /** Id of the chapter that teaches the term. */
  chapter: string;
}

const glossary: GlossaryEntry[] = raw;
export default glossary;
