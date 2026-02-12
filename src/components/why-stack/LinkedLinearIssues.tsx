"use client";

import { useState, useEffect } from "react";
import { getLinkedLinearIssues, generateLinearEvidenceSuggestions, type LinearIssue, type LinearEvidenceSuggestion } from "@/app/actions/linear";
import { getStatusColorClass, getPriorityLabel } from "@/lib/linear";

interface LinkedLinearIssuesProps {
  description: string | null;
  hypothesisStatement: string;
  onAddEvidence?: (text: string, type: "support" | "challenge") => Promise<void>;
}

export function LinkedLinearIssues({ 
  description, 
  hypothesisStatement,
  onAddEvidence 
}: LinkedLinearIssuesProps) {
  const [issues, setIssues] = useState<LinearIssue[]>([]);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<LinearEvidenceSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [addedSuggestions, setAddedSuggestions] = useState<Set<number>>(new Set());

  // Fetch linked issues when description changes
  useEffect(() => {
    async function fetchIssues() {
      if (!description) {
        setIssues([]);
        return;
      }

      setLoading(true);
      try {
        const linkedIssues = await getLinkedLinearIssues(description);
        setIssues(linkedIssues);
      } catch (error) {
        console.error("Error fetching Linear issues:", error);
        setIssues([]);
      } finally {
        setLoading(false);
      }
    }

    fetchIssues();
  }, [description]);

  // Reset suggestions when issues change
  useEffect(() => {
    setSuggestions([]);
    setShowSuggestions(false);
    setAddedSuggestions(new Set());
  }, [issues]);

  const handleGenerateSuggestions = async () => {
    if (issues.length === 0) return;
    
    setLoadingSuggestions(true);
    setShowSuggestions(true);
    try {
      const newSuggestions = await generateLinearEvidenceSuggestions(
        hypothesisStatement,
        description,
        issues
      );
      setSuggestions(newSuggestions);
    } catch (error) {
      console.error("Error generating suggestions:", error);
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleAddSuggestion = async (suggestion: LinearEvidenceSuggestion, index: number) => {
    if (onAddEvidence) {
      setAddedSuggestions(prev => new Set([...prev, index]));
      await onAddEvidence(suggestion.text, suggestion.type);
    }
  };

  if (!description || issues.length === 0) {
    if (loading) {
      return (
        <div className="text-xs text-slate-400 flex items-center gap-1.5">
          <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Checking for Linear issues...
        </div>
      );
    }
    return null;
  }

  return (
    <div className="space-y-3">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-medium text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5" viewBox="0 0 100 100" fill="currentColor">
            <path d="M50 0C22.4 0 0 22.4 0 50s22.4 50 50 50 50-22.4 50-50S77.6 0 50 0zm0 90c-22.1 0-40-17.9-40-40s17.9-40 40-40 40 17.9 40 40-17.9 40-40 40z"/>
            <path d="M70.7 29.3L40 60 29.3 49.3c-1.6-1.6-4.1-1.6-5.7 0s-1.6 4.1 0 5.7l13.5 13.5c.8.8 1.8 1.2 2.8 1.2s2-.4 2.8-1.2l33.5-33.5c1.6-1.6 1.6-4.1 0-5.7s-4-.8-5.5.0z"/>
          </svg>
          Linear Issues ({issues.length})
        </h4>
        {onAddEvidence && issues.length > 0 && (
          <button
            onClick={handleGenerateSuggestions}
            disabled={loadingSuggestions}
            className="text-xs text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1 disabled:opacity-50"
          >
            {loadingSuggestions ? (
              <>
                <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Analyzing...
              </>
            ) : (
              <>
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Suggest evidence
              </>
            )}
          </button>
        )}
      </div>

      {/* Issues List */}
      <div className="space-y-2">
        {issues.map((issue) => (
          <a
            key={issue.id}
            href={issue.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block p-3 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors group"
          >
            <div className="flex items-start gap-3">
              {/* Status indicator */}
              <div 
                className="w-3 h-3 rounded-full mt-1 flex-shrink-0"
                style={{ backgroundColor: issue.state.color }}
                title={issue.state.name}
              />
              
              <div className="flex-1 min-w-0">
                {/* Issue identifier and title */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-slate-500">
                    {issue.identifier}
                  </span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${getStatusColorClass(issue.state.type)}`}>
                    {issue.state.name}
                  </span>
                  {getPriorityLabel(issue.priority) && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {getPriorityLabel(issue.priority)}
                    </span>
                  )}
                </div>
                
                <p className="text-sm font-medium text-slate-700 mt-1 group-hover:text-indigo-600 transition-colors">
                  {issue.title}
                </p>
                
                {/* Assignee */}
                {issue.assignee && (
                  <div className="flex items-center gap-1.5 mt-2">
                    {issue.assignee.avatarUrl ? (
                      <img 
                        src={issue.assignee.avatarUrl} 
                        alt={issue.assignee.name}
                        className="w-4 h-4 rounded-full"
                      />
                    ) : (
                      <div className="w-4 h-4 rounded-full bg-slate-300 flex items-center justify-center text-[8px] text-white font-medium">
                        {issue.assignee.name.charAt(0)}
                      </div>
                    )}
                    <span className="text-xs text-slate-500">{issue.assignee.name}</span>
                  </div>
                )}

                {/* Labels */}
                {issue.labels.nodes.length > 0 && (
                  <div className="flex items-center gap-1 mt-2 flex-wrap">
                    {issue.labels.nodes.slice(0, 3).map(label => (
                      <span 
                        key={label.id}
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{ 
                          backgroundColor: `${label.color}20`,
                          color: label.color 
                        }}
                      >
                        {label.name}
                      </span>
                    ))}
                    {issue.labels.nodes.length > 3 && (
                      <span className="text-xs text-slate-400">
                        +{issue.labels.nodes.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* External link icon */}
              <svg className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 flex-shrink-0 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </div>
          </a>
        ))}
      </div>

      {/* AI Suggestions */}
      {showSuggestions && (
        <div className="mt-4 pt-4 border-t border-slate-200">
          <h5 className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Suggested Evidence from Linear
          </h5>
          
          {loadingSuggestions ? (
            <div className="text-xs text-slate-400 py-4 text-center">
              Analyzing Linear issues for evidence...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">
              No specific evidence found in the linked issues.
            </div>
          ) : (
            <div className="space-y-2">
              {suggestions.map((suggestion, index) => (
                <div 
                  key={index}
                  className={`p-3 rounded-lg border ${
                    suggestion.type === "support" 
                      ? "bg-emerald-50 border-emerald-200" 
                      : "bg-rose-50 border-rose-200"
                  } ${addedSuggestions.has(index) ? "opacity-50" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                          suggestion.type === "support"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-rose-100 text-rose-700"
                        }`}>
                          {suggestion.type === "support" ? "Support" : "Challenge"}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          from {suggestion.sourceIssue}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700">{suggestion.text}</p>
                      <p className="text-xs text-slate-500 mt-1 italic">{suggestion.reasoning}</p>
                    </div>
                    
                    {onAddEvidence && !addedSuggestions.has(index) && (
                      <button
                        onClick={() => handleAddSuggestion(suggestion, index)}
                        className={`px-2 py-1 text-xs font-medium rounded transition-colors flex-shrink-0 ${
                          suggestion.type === "support"
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-rose-600 text-white hover:bg-rose-700"
                        }`}
                      >
                        + Add
                      </button>
                    )}
                    
                    {addedSuggestions.has(index) && (
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Added
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
