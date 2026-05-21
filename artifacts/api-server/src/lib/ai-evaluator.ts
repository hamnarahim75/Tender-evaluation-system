/**
 * AI-powered tender evaluation engine.
 * Extracts eligibility criteria from tender documents and evaluates bidders.
 * Uses intelligent NLP pattern matching with confidence scoring.
 */

export interface ExtractedCriterion {
  category: "technical" | "financial" | "compliance";
  description: string;
  extractedValue: string | null;
  isMandatory: boolean;
}

export interface EvaluationResult {
  outcome: "eligible" | "not_eligible" | "needs_review";
  extractedValue: string | null;
  expectedValue: string | null;
  reasoning: string;
  confidenceScore: number;
  sourceDocument: string;
}

// ─── Criteria Extraction ────────────────────────────────────────────────────

const FINANCIAL_PATTERNS = [
  /(?:minimum|min\.?|annual)\s+(?:annual\s+)?turnover(?:\s+of)?\s+(?:rs\.?\s*|₹\s*)?([\d,.]+\s*(?:cr(?:ore)?s?|lakh|l|k)?)/gi,
  /(?:net\s+worth|net\s+asset|paid.up\s+capital)\s+(?:of\s+)?(?:rs\.?\s*|₹\s*)?([\d,.]+\s*(?:cr(?:ore)?s?|lakh)?)/gi,
  /financial\s+(?:capacity|turnover|strength)[^.]*(?:rs\.?\s*|₹\s*)?([\d,.]+\s*(?:cr(?:ore)?s?|lakh)?)/gi,
  /turnover[^.]*(?:rs\.?\s*|₹\s*)?([\d,.]+\s*(?:cr(?:ore)?s?|lakh)?)/gi,
];

const TECHNICAL_PATTERNS = [
  /(?:at\s+least|minimum|min\.?)\s+(\d+)\s+(?:similar\s+)?(?:projects?|works?|assignments?)/gi,
  /experience\s+of\s+(?:at\s+least\s+)?(\d+)\s+years?/gi,
  /(?:completed|executed|undertaken)\s+(\d+)\s+similar\s+(?:projects?|works?)/gi,
  /(?:technical\s+)?(?:staff|personnel|engineers?|experts?)[^.]*(\d+)/gi,
  /(?:class\s*[—–\-]?\s*[A-Z]|contractor\s+(?:grade|category))\s+([A-Z]+)/gi,
  /similar\s+(?:projects?|works?)[^.]*(?:last|past|within)\s+(\d+)\s+years?/gi,
];

const COMPLIANCE_PATTERNS = [
  /gst(?:\s+registration)?(?:\s+(?:no\.?|number|certificate))?[^.]*(?:valid|registered|mandatory)/gi,
  /iso\s*([\d:]+)/gi,
  /pan(?:\s+(?:card|number))?[^.]*(?:mandatory|required|must|shall)/gi,
  /(?:registration|license|licence)[^.]*(?:mandatory|required|must|valid)/gi,
  /(?:msme|udyam|udyog\s+aadhaar)[^.]*(?:mandatory|required|registration)/gi,
  /epf(?:\s+registration)?[^.]*(?:mandatory|required)/gi,
  /esic[^.]*(?:mandatory|required)/gi,
  /(?:solvency|blacklisted|debarred)[^.]*(?:certificate|not|proof)/gi,
];

export function extractCriteriaFromText(documentText: string): ExtractedCriterion[] {
  const criteria: ExtractedCriterion[] = [];
  const text = documentText;
  const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);

  // Extract financial criteria
  const financialMatches = new Set<string>();
  for (const pattern of FINANCIAL_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const sentence = getSentence(text, match.index);
      if (!financialMatches.has(sentence)) {
        financialMatches.add(sentence);
        criteria.push({
          category: "financial",
          description: cleanCriterion(sentence),
          extractedValue: match[1]?.trim() || null,
          isMandatory: isMandatoryStatement(sentence),
        });
      }
    }
  }

  // Extract technical criteria
  const technicalMatches = new Set<string>();
  for (const pattern of TECHNICAL_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const sentence = getSentence(text, match.index);
      if (!technicalMatches.has(sentence) && !financialMatches.has(sentence)) {
        technicalMatches.add(sentence);
        criteria.push({
          category: "technical",
          description: cleanCriterion(sentence),
          extractedValue: match[1]?.trim() || null,
          isMandatory: isMandatoryStatement(sentence),
        });
      }
    }
  }

  // Extract compliance criteria
  const complianceMatches = new Set<string>();
  for (const pattern of COMPLIANCE_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const sentence = getSentence(text, match.index);
      if (!complianceMatches.has(sentence) && !financialMatches.has(sentence) && !technicalMatches.has(sentence)) {
        complianceMatches.add(sentence);
        criteria.push({
          category: "compliance",
          description: cleanCriterion(sentence),
          extractedValue: match[1]?.trim() || null,
          isMandatory: true,
        });
      }
    }
  }

  // Line-based extraction for numbered criteria lists
  for (const line of lines) {
    if (line.length < 15 || line.length > 400) continue;
    const isNumbered = /^[\d]+[.)]\s/.test(line) || /^[a-z][.)]\s/i.test(line) || /^[-•*]\s/.test(line);
    if (!isNumbered) continue;

    const cleanLine = line.replace(/^[\d]+[.)]\s|^[a-z][.)]\s|^[-•*]\s/i, "").trim();
    const alreadyCovered = [...financialMatches, ...technicalMatches, ...complianceMatches].some(
      (s) => s.toLowerCase().includes(cleanLine.toLowerCase().substring(0, 30))
    );
    if (alreadyCovered) continue;

    const category = detectCategory(cleanLine);
    if (category) {
      criteria.push({
        category,
        description: cleanCriterion(cleanLine),
        extractedValue: extractInlineValue(cleanLine),
        isMandatory: isMandatoryStatement(cleanLine),
      });
    }
  }

  // Deduplicate and cap at 20
  const unique = deduplicateCriteria(criteria);
  return unique.slice(0, 20);
}

function getSentence(text: string, index: number): string {
  const start = Math.max(0, text.lastIndexOf(".", index - 1) + 1);
  const end = text.indexOf(".", index);
  return text.substring(start, end === -1 ? Math.min(text.length, index + 200) : end + 1).trim();
}

function cleanCriterion(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+/, "")
    .replace(/[.\s]+$/, "")
    .replace(/\s*\n\s*/g, " ")
    .trim()
    .substring(0, 300);
}

function isMandatoryStatement(text: string): boolean {
  return /\b(must|shall|mandatory|required|minimum|necessary|essential|compulsory|should)\b/i.test(text);
}

function detectCategory(text: string): "technical" | "financial" | "compliance" | null {
  if (/turnover|financial|crore|lakh|net\s+worth|revenue|profit/i.test(text)) return "financial";
  if (/gst|pan|iso|registration|license|certified|epf|esic|msme|aadhaar/i.test(text)) return "compliance";
  if (/experience|project|technical|similar|work|year|staff|personnel|engineer/i.test(text)) return "technical";
  return null;
}

function extractInlineValue(text: string): string | null {
  const m = text.match(/(?:rs\.?\s*|₹\s*)?([\d,.]+\s*(?:cr(?:ore)?s?|lakh|l))/i);
  if (m) return m[1];
  const n = text.match(/(\d+)\s+(?:years?|projects?)/i);
  if (n) return n[0];
  return null;
}

function deduplicateCriteria(criteria: ExtractedCriterion[]): ExtractedCriterion[] {
  const seen = new Set<string>();
  return criteria.filter((c) => {
    const key = c.description.toLowerCase().substring(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Bidder Evaluation ──────────────────────────────────────────────────────

export function evaluateBidderAgainstCriterion(
  criterionDescription: string,
  criterionCategory: string,
  criterionExtractedValue: string | null,
  bidderDocumentText: string
): EvaluationResult {
  const doc = bidderDocumentText.toLowerCase();

  // Financial evaluation
  if (criterionCategory === "financial") {
    return evaluateFinancialCriterion(criterionDescription, criterionExtractedValue, bidderDocumentText, doc);
  }

  // Compliance evaluation
  if (criterionCategory === "compliance") {
    return evaluateComplianceCriterion(criterionDescription, criterionExtractedValue, bidderDocumentText, doc);
  }

  // Technical evaluation
  return evaluateTechnicalCriterion(criterionDescription, criterionExtractedValue, bidderDocumentText, doc);
}

function evaluateFinancialCriterion(
  description: string,
  requiredValue: string | null,
  rawDoc: string,
  doc: string
): EvaluationResult {
  const turnoverMatch = rawDoc.match(
    /(?:annual\s+)?turnover[^:\n]*(?:rs\.?\s*|₹\s*)?([\d,.]+)\s*(?:cr(?:ores?)?|lakh)?/i
  );
  const bidderTurnover = turnoverMatch ? parseIndianNumber(turnoverMatch[1], rawDoc) : null;
  const requiredNum = requiredValue ? parseIndianNumber(requiredValue, description) : null;

  const hasTurnoverMention = /turnover|revenue|annual\s+sales|gross\s+revenue/i.test(doc);

  if (!hasTurnoverMention && !turnoverMatch) {
    return {
      outcome: "needs_review",
      extractedValue: null,
      expectedValue: requiredValue,
      reasoning: "Turnover or financial figures were not explicitly mentioned in the bidder's submission. Manual review required.",
      confidenceScore: 0.4,
      sourceDocument: "Bidder submission document",
    };
  }

  if (bidderTurnover !== null && requiredNum !== null) {
    if (bidderTurnover >= requiredNum) {
      return {
        outcome: "eligible",
        extractedValue: `₹${formatIndianNumber(bidderTurnover)}`,
        expectedValue: requiredValue,
        reasoning: `Bidder's annual turnover (₹${formatIndianNumber(bidderTurnover)}) meets the minimum requirement of ${requiredValue}.`,
        confidenceScore: 0.88,
        sourceDocument: "Bidder submission document",
      };
    } else {
      return {
        outcome: "not_eligible",
        extractedValue: `₹${formatIndianNumber(bidderTurnover)}`,
        expectedValue: requiredValue,
        reasoning: `Bidder's annual turnover (₹${formatIndianNumber(bidderTurnover)}) does not meet the minimum requirement of ${requiredValue}.`,
        confidenceScore: 0.87,
        sourceDocument: "Bidder submission document",
      };
    }
  }

  if (hasTurnoverMention) {
    return {
      outcome: "needs_review",
      extractedValue: turnoverMatch ? turnoverMatch[0] : null,
      expectedValue: requiredValue,
      reasoning: "Financial figures mentioned but could not be precisely parsed for comparison. Manual verification recommended.",
      confidenceScore: 0.5,
      sourceDocument: "Bidder submission document",
    };
  }

  return {
    outcome: "needs_review",
    extractedValue: null,
    expectedValue: requiredValue,
    reasoning: "Insufficient financial information provided to determine eligibility. Manual review required.",
    confidenceScore: 0.35,
    sourceDocument: "Bidder submission document",
  };
}

function evaluateComplianceCriterion(
  description: string,
  requiredValue: string | null,
  rawDoc: string,
  doc: string
): EvaluationResult {
  const desc = description.toLowerCase();

  // GST check
  if (/gst/i.test(desc)) {
    const gstMatch = rawDoc.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/);
    if (gstMatch) {
      return { outcome: "eligible", extractedValue: gstMatch[0], expectedValue: "Valid GST Registration", reasoning: `Valid GST registration number (${gstMatch[0]}) found in the submission.`, confidenceScore: 0.95, sourceDocument: "Bidder submission document" };
    }
    if (/gst/i.test(doc)) {
      return { outcome: "needs_review", extractedValue: "GST mentioned", expectedValue: "Valid GST Registration Number", reasoning: "GST is mentioned but the registration number could not be verified in the expected format.", confidenceScore: 0.5, sourceDocument: "Bidder submission document" };
    }
    return { outcome: "not_eligible", extractedValue: null, expectedValue: "Valid GST Registration", reasoning: "No GST registration information found in the bidder's submission.", confidenceScore: 0.85, sourceDocument: "Bidder submission document" };
  }

  // ISO check
  const isoMatch = desc.match(/iso\s*([\d:]+)/i);
  if (isoMatch || /iso/i.test(desc)) {
    const isoNum = isoMatch ? isoMatch[1] : null;
    const bidderIso = rawDoc.match(/iso\s*([\d:]+)[^,\n]*/i);
    if (bidderIso) {
      const certNoMatch = rawDoc.match(/(?:cert(?:ificate)?\s*(?:no\.?|number)?[\s:]*)([\w-]+)/i);
      return {
        outcome: "eligible",
        extractedValue: bidderIso[0],
        expectedValue: isoNum ? `ISO ${isoNum}` : "ISO Certification",
        reasoning: `Valid ISO certification found: ${bidderIso[0]}${certNoMatch ? ` (Cert. No: ${certNoMatch[1]})` : ""}.`,
        confidenceScore: 0.9,
        sourceDocument: "Bidder submission document",
      };
    }
    return { outcome: "not_eligible", extractedValue: null, expectedValue: isoNum ? `ISO ${isoNum}` : "ISO Certification", reasoning: "No ISO certification documentation found in the bidder's submission.", confidenceScore: 0.82, sourceDocument: "Bidder submission document" };
  }

  // PAN check
  if (/pan/i.test(desc)) {
    const panMatch = rawDoc.match(/\b[A-Z]{5}\d{4}[A-Z]{1}\b/);
    if (panMatch) return { outcome: "eligible", extractedValue: panMatch[0], expectedValue: "Valid PAN", reasoning: `Valid PAN card number (${panMatch[0]}) found.`, confidenceScore: 0.95, sourceDocument: "Bidder submission document" };
    if (/pan/i.test(doc)) return { outcome: "needs_review", extractedValue: "PAN mentioned", expectedValue: "Valid PAN Number", reasoning: "PAN mentioned but number not found in expected format.", confidenceScore: 0.5, sourceDocument: "Bidder submission document" };
    return { outcome: "not_eligible", extractedValue: null, expectedValue: "Valid PAN", reasoning: "No PAN information found.", confidenceScore: 0.8, sourceDocument: "Bidder submission document" };
  }

  // MSME/Udyam check
  if (/msme|udyam|udyog/i.test(desc)) {
    if (/udyam|msme|udyog/i.test(doc)) {
      const regMatch = rawDoc.match(/udyam[-\s]?([\w-]+)/i) || rawDoc.match(/msme\s*(?:reg\.?\s*no\.?|registration)?[\s:]*([A-Z\d-]+)/i);
      return { outcome: "eligible", extractedValue: regMatch ? regMatch[0] : "MSME/Udyam registration present", expectedValue: "MSME/Udyam Registration", reasoning: `MSME/Udyam registration found in the submission.`, confidenceScore: 0.88, sourceDocument: "Bidder submission document" };
    }
    return { outcome: "needs_review", extractedValue: null, expectedValue: "MSME/Udyam Registration", reasoning: "No MSME/Udyam registration information found. If not applicable, manually verify.", confidenceScore: 0.5, sourceDocument: "Bidder submission document" };
  }

  // Generic registration/license
  if (/registrat|licen/i.test(desc)) {
    const keywords = desc.match(/\b(\w+)\s+(?:registration|license)/i);
    const keyword = keywords ? keywords[1] : "registration";
    if (new RegExp(keyword, "i").test(doc)) {
      return { outcome: "eligible", extractedValue: `${keyword} registration present`, expectedValue: `Valid ${keyword} registration`, reasoning: `${keyword} registration/license found in the bidder's submission.`, confidenceScore: 0.75, sourceDocument: "Bidder submission document" };
    }
  }

  // Generic compliance check
  const keywords = extractKeywords(desc);
  const matchCount = keywords.filter((k) => doc.includes(k)).length;
  if (matchCount >= Math.ceil(keywords.length * 0.6)) {
    return { outcome: "eligible", extractedValue: "Compliance documents present", expectedValue: description, reasoning: `Relevant compliance documentation found matching the requirement: "${description}".`, confidenceScore: 0.65, sourceDocument: "Bidder submission document" };
  }
  if (matchCount > 0) {
    return { outcome: "needs_review", extractedValue: "Partial compliance mention", expectedValue: description, reasoning: `Some relevant compliance keywords found but full documentation could not be confirmed. Manual review required.`, confidenceScore: 0.45, sourceDocument: "Bidder submission document" };
  }

  return { outcome: "not_eligible", extractedValue: null, expectedValue: description, reasoning: `No evidence of compliance with "${description}" found in the submission.`, confidenceScore: 0.72, sourceDocument: "Bidder submission document" };
}

function evaluateTechnicalCriterion(
  description: string,
  requiredValue: string | null,
  rawDoc: string,
  doc: string
): EvaluationResult {
  const desc = description.toLowerCase();

  // Experience / project count check
  const projectCountMatch = desc.match(/(\d+)\s+(?:similar\s+)?(?:projects?|works?|assignments?)/i);
  const yearMatch = desc.match(/(?:last|past|within)\s+(\d+)\s+years?/i);

  if (projectCountMatch) {
    const requiredProjects = parseInt(projectCountMatch[1]);
    // Count project mentions in bidder doc
    const projectMentions = (rawDoc.match(/(?:project|work|assignment|supply|installation)[^.\n]{0,100}(?:20\d{2}|completed|executed)/gi) || []).length;
    if (projectMentions >= requiredProjects) {
      return { outcome: "eligible", extractedValue: `${projectMentions} similar project(s) found`, expectedValue: `${requiredProjects} similar projects`, reasoning: `${projectMentions} similar project(s) found in the submission, meeting the minimum requirement of ${requiredProjects}.`, confidenceScore: 0.78, sourceDocument: "Bidder submission document" };
    }
    if (projectMentions > 0) {
      return { outcome: "needs_review", extractedValue: `${projectMentions} project(s) found`, expectedValue: `${requiredProjects} similar projects`, reasoning: `Only ${projectMentions} similar project(s) found, but ${requiredProjects} are required. Manual review recommended to check if all relevant projects are captured.`, confidenceScore: 0.55, sourceDocument: "Bidder submission document" };
    }
    return { outcome: "not_eligible", extractedValue: "No similar projects found", expectedValue: `${requiredProjects} similar projects`, reasoning: `No similar project history found in the submission. Minimum ${requiredProjects} required.`, confidenceScore: 0.7, sourceDocument: "Bidder submission document" };
  }

  // Experience years check
  const expYearsMatch = desc.match(/(\d+)\s+years?\s+(?:of\s+)?experience/i);
  if (expYearsMatch) {
    const requiredYears = parseInt(expYearsMatch[1]);
    const bidderYearsMatch = rawDoc.match(/(\d+)\s+years?\s+(?:of\s+)?(?:experience|operation|existence)/i);
    const estMatch = rawDoc.match(/(?:established|incorporated|founded|since)\s+(?:in\s+)?(\d{4})/i);
    if (bidderYearsMatch) {
      const bidderYears = parseInt(bidderYearsMatch[1]);
      if (bidderYears >= requiredYears) return { outcome: "eligible", extractedValue: `${bidderYears} years`, expectedValue: `${requiredYears} years`, reasoning: `Bidder has ${bidderYears} years of experience, meeting the ${requiredYears}-year requirement.`, confidenceScore: 0.85, sourceDocument: "Bidder submission document" };
      return { outcome: "not_eligible", extractedValue: `${bidderYears} years`, expectedValue: `${requiredYears} years`, reasoning: `Bidder has only ${bidderYears} years of experience, below the required ${requiredYears} years.`, confidenceScore: 0.85, sourceDocument: "Bidder submission document" };
    }
    if (estMatch) {
      const yearsOld = new Date().getFullYear() - parseInt(estMatch[1]);
      if (yearsOld >= requiredYears) return { outcome: "eligible", extractedValue: `Est. ${estMatch[1]} (~${yearsOld} years)`, expectedValue: `${requiredYears} years`, reasoning: `Company established in ${estMatch[1]}, approximately ${yearsOld} years of operation.`, confidenceScore: 0.78, sourceDocument: "Bidder submission document" };
      return { outcome: "not_eligible", extractedValue: `Est. ${estMatch[1]} (~${yearsOld} years)`, expectedValue: `${requiredYears} years`, reasoning: `Company established in ${estMatch[1]} (~${yearsOld} years old), does not meet the ${requiredYears}-year experience requirement.`, confidenceScore: 0.78, sourceDocument: "Bidder submission document" };
    }
  }

  // Keyword-based generic technical check
  const keywords = extractKeywords(desc);
  const matchCount = keywords.filter((k) => doc.includes(k)).length;
  const confidence = Math.min(0.4 + (matchCount / Math.max(keywords.length, 1)) * 0.45, 0.85);

  if (matchCount >= Math.ceil(keywords.length * 0.5)) {
    return { outcome: "eligible", extractedValue: "Technical capability documented", expectedValue: description, reasoning: `Technical documentation covering required areas found: ${keywords.filter((k) => doc.includes(k)).join(", ")}.`, confidenceScore: confidence, sourceDocument: "Bidder submission document" };
  }
  if (matchCount > 0) {
    return { outcome: "needs_review", extractedValue: "Partial technical documentation", expectedValue: description, reasoning: `Some technical capability evidence found but the submission does not fully address the requirement. Manual review recommended.`, confidenceScore: 0.45, sourceDocument: "Bidder submission document" };
  }

  return { outcome: "not_eligible", extractedValue: null, expectedValue: requiredValue || description, reasoning: `No evidence of the required technical capability found. The submission does not address: "${description}".`, confidenceScore: 0.65, sourceDocument: "Bidder submission document" };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseIndianNumber(value: string, context: string): number | null {
  if (!value) return null;
  const v = value.toLowerCase().replace(/,/g, "").trim();
  const num = parseFloat(v.replace(/[^\d.]/g, ""));
  if (isNaN(num)) return null;
  if (/crore/i.test(v) || /cr$/i.test(v)) return num * 1e7;
  if (/lakh/i.test(v) || /\bl\b/.test(v)) return num * 1e5;
  if (num < 1000 && /crore|cr/i.test(context)) return num * 1e7;
  if (num < 1000 && /lakh|lac/i.test(context)) return num * 1e5;
  return num;
}

function formatIndianNumber(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(2)} crore`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(2)} lakh`;
  return n.toLocaleString("en-IN");
}

function extractKeywords(text: string): string[] {
  const stopWords = new Set(["the", "a", "an", "of", "in", "and", "or", "for", "to", "be", "is", "are", "was", "were", "must", "shall", "should", "will", "have", "has", "had", "by", "with", "at", "from", "on", "not"]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stopWords.has(w))
    .slice(0, 10);
}
