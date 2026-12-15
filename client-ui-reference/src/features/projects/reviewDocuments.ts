import { summaryFacts } from "./summaryFields";
import { officeText } from "../../shared/officeText";
import { legacyWordText } from "../../shared/legacyWordText";
import { imageText, pdfText } from "../../shared/pdfText";
import { documentPath } from "../../shared/tenderPack";
import type { Tender } from "./TenderIntake";

type Field =
  | "title"
  | "client"
  | "value"
  | "deadline"
  | "scope"
  | "priceQuality"
  | "socialValue";
export type Evidence = {
  file: string;
  page?: number;
  sheet?: string;
  inclusion?: { quality: string; social: string; page?: number; quote: string };
  quote: string;
  value: string;
};
export type EvidenceMap = Partial<Record<Field, Evidence>>;
const labels: Record<Field, string> = {
  title: "project name|project title|tender title|contract title|title|project",
  client: "client|contracting authority|buyer|employer",
  value:
    "estimated (?:contract )?value|contract value|project budget|estimated budget|budget",
  deadline:
    "submission deadline|deadline for (?:submission|receipt) of tenders|tender return date|closing date|deadline|due date",
  scope:
    "scope(?: of (?:works|work))?|project description|description of works|description|works|summary",
  priceQuality: "price\\s*/\\s*quality|price quality split|price quality ratio",
  socialValue: "social value(?: weighting| weight)?",
};
const textFile = /\.(txt|md|csv|tsv|json)$/i;
const images = /\.(png|jpe?g|webp|bmp)$/i;
const filename = (name: string) => name.split(/[\\/]/).pop() || name;
function priority(name: string) {
  if (/superseded|template|sample document/i.test(name)) return 8;
  const base = filename(name);
  if (
    /instructions? (?:for|to) tender|invitation to tender|tender particulars|contract notice|tender summary/i.test(
      base,
    )
  )
    return 0;
  if (
    /front cover|project brief|tender brief|tender information|contract details/i.test(
      base,
    )
  )
    return 1;
  if (
    /employer.?s requirements|preliminar|social value|scope of works|specification/i.test(
      base,
    )
  )
    return 2;
  if (textFile.test(base) || /\.docx$/i.test(base)) return 3;
  return 4;
}
const additionalLabels = {
  "Clarification deadline":
    "(?:tender )?clarifications? deadline|deadline for (?:tender )?queries|deadline for questions",
  "Site visit": "procedure for site visits|site visit(?: date)?|site viewing",
  "Site visit contact": "client contact for site visit|site visit contact",
  "Client department": "client department",
  "Invitation issued": "date of ITT issue|ITT issue date",
  "Evaluation completion": "(?:anticipated )?evaluation completion date",
  "Cabinet approval": "(?:anticipated )?cabinet approval date",
  "Tender outcome notification": "tender outcome notification date",
  "Mobilisation period": "mobilisation period",
  "Possession date": "(?:anticipated )?date of possession|possession date",
  "End of rectification period":
    "(?:anticipated )?date of end of rectification period",
  "Contract duration": "contract duration|construction period|contract period",
  "Start on site": "start on site|anticipated start date|commencement date",
  "Completion date":
    "(?:anticipated )?date of practical completion|practical completion date|date for completion of the works|construction completion date",
  "Form of contract": "form of contract|contract form|type of contract",
  "Project address": "site address|project address|site location",
  "Contract administrator": "contract administrator",
  "Principal designer": "principal designer",
  "Quantity surveyor": "quantity surveyor",
  "Submission method": "submission method|tender submission portal",
};
export type PackFacts = Record<string, Evidence>;
function findEvidence(
  text: string,
  file: string,
  evidence: EvidenceMap,
  facts: PackFacts,
) {
  for (const [n, raw] of text.split("\f").entries()) {
    const sheet = raw.trimStart().match(/^Sheet: ([^\n]+)/)?.[1];
    if (sheet && /worked example|template|example only/i.test(sheet)) continue;
    const clean = raw
      .replace(/&#(?:x0*20|0*32);|&nbsp;|&#(?:160|xa0);/gi, " ")
      .replace(/\*\*/g, "");
    const page = clean
      .replace(/^Row \d+ \| /gm, "")
      .replace(/\r/g, "")
      .replace(/[^\S\n]+/g, " ")
      .replace(/ *\n */g, "\n")
      .replace(/\n{2,}/g, "\n")
      .trim();
    function save(key: Field, value: string, quote: string) {
      if (evidence[key] || !value.trim()) return;
      evidence[key] = {
        file,
        page: /\.pdf$/i.test(file) ? n + 1 : undefined,
        sheet,
        quote: quote.trim().slice(0, 700),
        value: value.trim(),
      };
    }
    const budget = page.match(
      /(?:^|\n)(?:\d+[.)]? +)?(?:project budget|estimated contract value|estimated project value) *(?:(?:[:=|–—-] *\n? *)|\n| +)((?:£|GBP|€|EUR|USD|\$) *\d[\d,]*(?:\.\d+)?(?: *(?:million|thousand|[mk]\b))?)(?= *(?:\n|$))/i,
    );
    if (budget && /[1-9]/.test(budget[1]))
      save("value", budget[1].trim(), budget[0]);
    for (const key of Object.keys(labels) as Field[]) {
      if (evidence[key]) continue;
      const pattern = new RegExp(
        "(?:^|\\n)(?:\\d+(?:\\.\\d+)*[.)]?\\s+)?(?:" +
          labels[key] +
          ") *[:=,] *(?:\\n)?([^\\n]{1,400})",
        "i",
      );
      const hit = page.match(pattern);
      if (
        !hit ||
        /^\W*$/.test(hit[1]) ||
        /^(?:n\/a|tbc|to be confirmed|\[.*\])$/i.test(hit[1].trim())
      )
        continue;
      if (key === "deadline" && !/\d/.test(hit[1])) continue;
      if (
        key === "value" &&
        (!/^(?:(?:GBP|EUR|USD|£|€|\$)\s*)?\d[\d,. ]*(?:\s*(?:m|million|k|thousand|GBP|pounds))?(?:\s+(?:(?:excl\.?|excludes|including|excluding|plus)\s+VAT))?$/i.test(
          hit[1].trim(),
        ) ||
          !/[1-9]/.test(hit[1]))
      )
        continue;
      save(key, hit[1], hit[0]);
    }
    const factPage = page
      .replace(
        /(anticipated evaluation|anticipated cabinet approval|tender outcome notification|date of practical|date of end of) *\n/gi,
        "$1 ",
      )
      .replace(/(form of contract:[^\n]+)\n(edition with [^\n]+)/gi, "$1 $2");
    for (const [label, pattern] of Object.entries(additionalLabels)) {
      if (facts[label]) continue;
      const match = factPage.match(
        new RegExp(
          "(?:^|\\n)(?:[•\\d.()]+ *)?(?:" +
            pattern +
            ") *[:=] *(?:\\n)?([^\\n]{2,200})",
          "i",
        ),
      );
      if (match && !/^(?:see |refer to|n\/a|tbc|\[)/i.test(match[1]))
        facts[label] = {
          value: match[1].trim(),
          file,
          page: /\.pdf$/i.test(file) ? n + 1 : undefined,
          sheet,
          quote: match[0].trim(),
        };
    }
    const flat = page.replace(/\s+/g, " ");
    const weighting = flat
      .replace(/\b\d(?:\s+\d){1,2}\s*%/g, (digits) => digits.replace(/\s/g, ""))
      .replace(/q\s*u\s*a\s*l\s*i\s*t\s*y/gi, "Quality")
      .replace(/p\s*r\s*i\s*c\s*e/gi, "Price");
    const ratio = weighting.match(
      /(\d{1,3})\s*%\s*(Quality|Price)\s*(?:\/|and|,|:)\s*(\d{1,3})\s*%\s*(Quality|Price)/i,
    );
    if (
      ratio &&
      ratio[2].toLowerCase() !== ratio[4].toLowerCase() &&
      +ratio[1] + +ratio[3] === 100
    ) {
      const priceFirst = ratio[2].toLowerCase() === "price";
      save(
        "priceQuality",
        (priceFirst ? ratio[1] : ratio[3]) +
          "% price / " +
          (priceFirst ? ratio[3] : ratio[1]) +
          "% quality",
        ratio[0],
      );
    }
    const inclusion = weighting.match(
      /\bQuality\s*(\d+(?:\.\d+)?)\s*%\s*\(\s*(?:including\s+)?Social Value\s*(\d+(?:\.\d+)?)\s*%\s*\)/i,
    );
    const split = evidence.priceQuality;
    if (
      inclusion &&
      split?.file === file &&
      !split.inclusion &&
      Number(inclusion[2]) <= Number(inclusion[1]) &&
      split.value.includes(inclusion[1] + "% quality")
    ) {
      split.inclusion = {
        quality: inclusion[1],
        social: inclusion[2],
        page: /\.pdf$/i.test(file) ? n + 1 : undefined,
        quote: inclusion[0],
      };
    }
    const social = flat.match(
      /social value (?:score|weighting)(?: allocated)? (?:is|of|at) (\d+(?:\.\d+)?%)\s+(?:of|within)/i,
    );
    if (social) save("socialValue", social[1], social[0]);
    if (!evidence.scope) {
      const section = page.match(
        /(?:^|\n)(?:\d+\.?\s*)?scope of works\s*\n([\s\S]{25,})/i,
      );
      const sentence = flat.match(
        /\bthe works (?:comprise|consist of|include) [^.!?]{25,600}[.!?]/i,
      );
      if (section) {
        const excerpt = section[1]
          .split(/\n\d+\.\s+[A-Z][A-Z ]{5,}(?:\n|$)/)[0]
          .trim();
        save("scope", excerpt, excerpt);
      } else if (sentence) save("scope", sentence[0], sentence[0]);
    }
  }
}

export async function reviewDocuments(
  files: File[],
  progress?: (current: number, total: number, file: string) => void,
) {
  const ordered = [...files].sort(
    (a, b) => priority(a.name) - priority(b.name),
  );
  const evidence: EvidenceMap = {};
  const documents: Tender["files"] = [];
  const facts: PackFacts = {};
  for (const [i, file] of ordered.entries()) {
    const path = documentPath(file);
    const update = (detail = "") =>
      progress?.(i + 1, ordered.length, filename(path) + detail);
    update();
    let text = "",
      note = "",
      pages: number | undefined,
      gaps: number[] | undefined,
      ocrPages: number | undefined;
    try {
      if (textFile.test(path)) text = await file.text();
      else if (/\.pdf$/i.test(path)) {
        const pdf = await pdfText(file, (page, total) =>
          update(" · p. " + page + "/" + total),
        );
        ({ text, pages, gaps, ocrPages } = pdf);
        if (gaps.length)
          note =
            "Check pages " +
            gaps.join(", ") +
            " (incomplete or no readable text)";
      } else if (/\.doc$/i.test(path)) text = await legacyWordText(file);
      else if (/\.(xlsx|docx)$/i.test(path))
        text = await officeText(file, true);
      else if (images.test(path)) {
        text = await imageText(file);
        ocrPages = text ? 1 : 0;
      } else note = "Unsupported format";
      if (!note) note = text.trim() ? "Text extracted" : "No readable text";
      if (priority(path) < 8) {
        findEvidence(text, path, evidence, facts);
        summaryFacts(text, path, facts);
      }
    } catch (e) {
      note =
        e instanceof Error
          ? "Review required: " + e.message
          : "Could not extract text";
    }
    documents.push({
      name: path,
      size: file.size,
      text,
      readable: !!text.trim(),
      note,
      pages,
      gaps,
      ocrPages,
    });
  }
  return { documents, evidence, facts };
}
