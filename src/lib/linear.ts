// Linear API client for fetching issue data

const LINEAR_API_ENDPOINT = "https://api.linear.app/graphql";

export interface LinearIssue {
  id: string;
  identifier: string; // e.g., "INF-123"
  title: string;
  description: string | null;
  url: string;
  state: {
    id: string;
    name: string;
    color: string;
    type: string; // "backlog", "unstarted", "started", "completed", "canceled"
  };
  priority: number; // 0 = No priority, 1 = Urgent, 2 = High, 3 = Medium, 4 = Low
  assignee: {
    id: string;
    name: string;
    avatarUrl: string | null;
  } | null;
  labels: {
    nodes: Array<{
      id: string;
      name: string;
      color: string;
    }>;
  };
  comments: {
    nodes: Array<{
      id: string;
      body: string;
      createdAt: string;
      user: {
        name: string;
      } | null;
    }>;
  };
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

// Extract Linear issue identifiers from text (e.g., "INF-123" from URLs or plain text)
export function extractLinearIdentifiers(text: string): string[] {
  // Match Linear URLs like https://linear.app/inflection/issue/INF-123
  const urlPattern = /https:\/\/linear\.app\/[^\/]+\/issue\/([A-Z]+-\d+)/gi;
  // Match standalone identifiers like INF-123
  const identifierPattern = /\b([A-Z]{2,}-\d+)\b/g;
  
  const identifiers = new Set<string>();
  
  // Extract from URLs first
  let match;
  while ((match = urlPattern.exec(text)) !== null) {
    identifiers.add(match[1].toUpperCase());
  }
  
  // Also check for standalone identifiers (less reliable, might match non-Linear IDs)
  // Only add if they look like Linear IDs and we found at least one URL
  // For safety, we'll only extract from URLs for now
  
  return Array.from(identifiers);
}

// Extract full Linear URLs from text
export function extractLinearUrls(text: string): string[] {
  const urlPattern = /https:\/\/linear\.app\/[^\/]+\/issue\/[A-Z]+-\d+/gi;
  const matches = text.match(urlPattern);
  return matches ? [...new Set(matches)] : [];
}

// Parse a Linear URL to extract workspace and identifier
export function parseLinearUrl(url: string): { workspace: string; identifier: string } | null {
  const match = url.match(/https:\/\/linear\.app\/([^\/]+)\/issue\/([A-Z]+-\d+)/i);
  if (match) {
    return {
      workspace: match[1],
      identifier: match[2].toUpperCase(),
    };
  }
  return null;
}

// Fetch a single issue by identifier
export async function fetchLinearIssue(identifier: string): Promise<LinearIssue | null> {
  const apiKey = process.env.LINEAR_API_KEY;
  
  if (!apiKey) {
    console.warn("LINEAR_API_KEY not configured");
    return null;
  }

  const query = `
    query GetIssue($identifier: String!) {
      issue(id: $identifier) {
        id
        identifier
        title
        description
        url
        state {
          id
          name
          color
          type
        }
        priority
        assignee {
          id
          name
          avatarUrl
        }
        labels {
          nodes {
            id
            name
            color
          }
        }
        comments(first: 10) {
          nodes {
            id
            body
            createdAt
            user {
              name
            }
          }
        }
        createdAt
        updatedAt
        completedAt
      }
    }
  `;

  try {
    const response = await fetch(LINEAR_API_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": apiKey,
      },
      body: JSON.stringify({
        query,
        variables: { identifier },
      }),
    });

    if (!response.ok) {
      console.error("Linear API error:", response.status, response.statusText);
      return null;
    }

    const data = await response.json();
    
    if (data.errors) {
      console.error("Linear GraphQL errors:", data.errors);
      return null;
    }

    return data.data?.issue || null;
  } catch (error) {
    console.error("Error fetching Linear issue:", error);
    return null;
  }
}

// Parse identifier like "PI-3780" into team key and number
function parseIdentifier(identifier: string): { teamKey: string; number: number } | null {
  const match = identifier.match(/^([A-Z]+)-(\d+)$/i);
  if (match) {
    return {
      teamKey: match[1].toUpperCase(),
      number: parseInt(match[2], 10),
    };
  }
  return null;
}

// Fetch multiple issues by identifiers
export async function fetchLinearIssues(identifiers: string[]): Promise<LinearIssue[]> {
  if (identifiers.length === 0) return [];
  
  const apiKey = process.env.LINEAR_API_KEY;
  
  if (!apiKey) {
    console.warn("LINEAR_API_KEY not configured");
    return [];
  }

  // Query issues by team key and number
  const query = `
    query GetIssueByNumber($teamKey: String!, $number: Float!) {
      issues(filter: { team: { key: { eq: $teamKey } }, number: { eq: $number } }, first: 1) {
        nodes {
          id
          identifier
          title
          description
          url
          state {
            id
            name
            color
            type
          }
          priority
          assignee {
            id
            name
            avatarUrl
          }
          labels {
            nodes {
              id
              name
              color
            }
          }
          comments(first: 10) {
            nodes {
              id
              body
              createdAt
              user {
                name
              }
            }
          }
          createdAt
          updatedAt
          completedAt
        }
      }
    }
  `;

  try {
    const allIssues: LinearIssue[] = [];
    
    for (const identifier of identifiers) {
      const parsed = parseIdentifier(identifier);
      if (!parsed) {
        console.warn("Could not parse Linear identifier:", identifier);
        continue;
      }

      const response = await fetch(LINEAR_API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": apiKey,
        },
        body: JSON.stringify({
          query,
          variables: { teamKey: parsed.teamKey, number: parsed.number },
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        console.error("Linear API error:", response.status, response.statusText, text);
        continue;
      }

      const data = await response.json();
      
      if (data.errors) {
        console.error("Linear GraphQL errors:", JSON.stringify(data.errors));
        continue;
      }

      const issues = data.data?.issues?.nodes || [];
      if (issues.length > 0) {
        allIssues.push(issues[0]);
      }
    }
    
    return allIssues;
  } catch (error) {
    console.error("Error fetching Linear issues:", error);
    return [];
  }
}

// Get status color class based on state type
export function getStatusColorClass(stateType: string): string {
  switch (stateType) {
    case "completed":
      return "bg-emerald-100 text-emerald-700";
    case "canceled":
      return "bg-slate-100 text-slate-500";
    case "started":
      return "bg-amber-100 text-amber-700";
    case "unstarted":
      return "bg-slate-100 text-slate-600";
    case "backlog":
      return "bg-slate-50 text-slate-500";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

// Get priority label
export function getPriorityLabel(priority: number): string | null {
  switch (priority) {
    case 1: return "Urgent";
    case 2: return "High";
    case 3: return "Medium";
    case 4: return "Low";
    default: return null;
  }
}

// Format Linear issue for AI context
export function formatIssueForAI(issue: LinearIssue): string {
  const parts = [
    `Issue: ${issue.identifier} - ${issue.title}`,
    `Status: ${issue.state.name} (${issue.state.type})`,
  ];
  
  if (issue.assignee) {
    parts.push(`Assignee: ${issue.assignee.name}`);
  }
  
  if (issue.description) {
    // Truncate long descriptions
    const desc = issue.description.length > 500 
      ? issue.description.substring(0, 500) + "..."
      : issue.description;
    parts.push(`Description: ${desc}`);
  }
  
  if (issue.comments.nodes.length > 0) {
    parts.push(`Recent comments:`);
    issue.comments.nodes.slice(0, 5).forEach(comment => {
      const commenter = comment.user?.name || "Unknown";
      const body = comment.body.length > 200 
        ? comment.body.substring(0, 200) + "..."
        : comment.body;
      parts.push(`  - ${commenter}: ${body}`);
    });
  }
  
  if (issue.completedAt) {
    parts.push(`Completed: ${new Date(issue.completedAt).toLocaleDateString()}`);
  }
  
  return parts.join("\n");
}
