"use server";

import { 
  extractLinearIdentifiers, 
  fetchLinearIssues, 
  formatIssueForAI,
  type LinearIssue 
} from "@/lib/linear";
import Anthropic from "@anthropic-ai/sdk";
import { getCompanyContext } from "./settings";

// Re-export types for client use
export type { LinearIssue } from "@/lib/linear";

// Fetch Linear issues linked in a hypothesis description
export async function getLinkedLinearIssues(description: string | null): Promise<LinearIssue[]> {
  if (!description) return [];
  
  const identifiers = extractLinearIdentifiers(description);
  if (identifiers.length === 0) return [];
  
  return fetchLinearIssues(identifiers);
}

// Check if Linear API is configured
export async function isLinearConfigured(): Promise<boolean> {
  return !!process.env.LINEAR_API_KEY;
}

export interface LinearEvidenceSuggestion {
  type: "support" | "challenge";
  text: string;
  reasoning: string;
  sourceIssue: string; // The Linear issue identifier this came from
}

// Generate evidence suggestions based on Linear issue progress
export async function generateLinearEvidenceSuggestions(
  hypothesisStatement: string,
  hypothesisDescription: string | null,
  linkedIssues: LinearIssue[]
): Promise<LinearEvidenceSuggestion[]> {
  if (linkedIssues.length === 0) return [];
  
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return [];

  const anthropic = new Anthropic({ apiKey });
  
  // Get company context
  const companyContext = await getCompanyContext();

  // Format issues for AI
  const issuesContext = linkedIssues
    .map(issue => formatIssueForAI(issue))
    .join("\n\n---\n\n");

  const prompt = `You are analyzing Linear issues linked to a hypothesis to suggest supporting evidence or challenges based on the work progress.

${companyContext ? `COMPANY CONTEXT:\n${companyContext}\n\n` : ""}HYPOTHESIS:
"${hypothesisStatement}"

${hypothesisDescription ? `DESCRIPTION:\n${hypothesisDescription}\n\n` : ""}LINKED LINEAR ISSUES:
${issuesContext}

Based on the Linear issues above, suggest evidence that either SUPPORTS or CHALLENGES this hypothesis. Look for:

FOR SUPPORTING EVIDENCE:
- Completed work that validates the hypothesis
- Positive results mentioned in comments
- Successful implementations or experiments
- Metrics or data points mentioned that confirm the hypothesis
- Features shipped that demonstrate the hypothesis is working

FOR CHALLENGES:
- Blockers or issues encountered that cast doubt on the hypothesis
- Negative feedback in comments
- Failed experiments or approaches
- Unexpected difficulties that suggest the hypothesis may be flawed
- Scope changes that indicate the original assumption was wrong

IMPORTANT RULES:
1. Only suggest evidence that is DIRECTLY derived from the Linear issues shown
2. Each suggestion must cite the specific issue (e.g., "Based on INF-123...")
3. Be specific - quote or reference actual content from the issues
4. Don't make up or assume information not present in the issues
5. It's OK to return fewer suggestions or none if there's no clear evidence
6. Focus on actionable, meaningful evidence - not trivial observations

Return a JSON array with this structure:
[
  {
    "type": "support" or "challenge",
    "text": "The evidence statement (1-2 sentences)",
    "reasoning": "Why this counts as evidence (1 sentence)",
    "sourceIssue": "INF-123"
  }
]

Return an empty array [] if there's no meaningful evidence to suggest.
Return ONLY the JSON array, no other text.`;

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });

    const content = response.content[0];
    if (content.type !== "text") return [];

    // Parse JSON response
    const jsonMatch = content.text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const suggestions = JSON.parse(jsonMatch[0]) as LinearEvidenceSuggestion[];
    
    // Validate structure
    return suggestions.filter(s => 
      (s.type === "support" || s.type === "challenge") &&
      typeof s.text === "string" &&
      typeof s.reasoning === "string" &&
      typeof s.sourceIssue === "string"
    );
  } catch (error) {
    console.error("Error generating Linear evidence suggestions:", error);
    return [];
  }
}
