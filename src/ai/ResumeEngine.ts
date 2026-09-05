// src/ai/ResumeEngine.ts
import { UserProfile } from "../contexts/AppContext";

/* ------------------------------------------------------------------ */
/* 1. STRUCTURE DEFINITIONS (Interfaces)                              */
/* ------------------------------------------------------------------ */

interface DetailedMatch {
  match: string;
  evidence: string;
  quality: "Strong" | "Good" | "Weak";
  reason: string;
}

interface ImprovementArea {
  area: string;
  suggestion: string;
  importance: "High" | "Medium" | "Low";
}

interface ActionableSuggestion {
  priority: "High" | "Medium" | "Low";
  heading: string;
  items: string[];
}

export interface ResumeAnalysis {
  tailoringScore: number;
  alignmentAnalysis: string;
  strengths: DetailedMatch[];
  improvementAreas: ImprovementArea[];
  actionableSuggestions: ActionableSuggestion[];
  error?: boolean | string;
  message?: string;
  
  // --- FIELDS FOR NAME VALIDATION ---
  nameOnResume: string;
  nameVerificationAlert: boolean;

  // --- FIELDS FOR RESUME VALIDATION ---
  isResume: boolean;
  isResumeAlert: string;
}

// Check if the match object has enough content to be displayed.
const isValidMatch = (match: DetailedMatch): boolean => {
  return !!match.match && !!match.reason;
};

/* ------------------------------------------------------------------ */
/* 2. MAIN ANALYSIS FUNCTION                                          */
/* ------------------------------------------------------------------ */
export async function analyzeResume(
  userProfile: UserProfile,
  resumeText: string,
  goalJob: string,
  goalJobDescription: string,
  userName: string // <-- NEW ARGUMENT
): Promise<ResumeAnalysis> {
  const API_ENDPOINT = "http://localhost:3001/api/analyze";

  // Pre-flight guard
  if (!resumeText || resumeText.trim().length < 50) {
    return {
      tailoringScore: 0,
      alignmentAnalysis: "",
      strengths: [],
      improvementAreas: [],
      actionableSuggestions: [],
      error: "Resume text is too short.",
      message: "Please provide a resume with sufficient content to analyze.",
      nameOnResume: "", // Default values for new fields
      nameVerificationAlert: false,
      // --- VVV FIX 1 OF 4 VVV ---
      isResume: false,
      isResumeAlert: "Resume text is too short.",
      // --- ^^^ END OF FIX ^^^ ---
    };
  }

  try {
    const response = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resumeText,
        jobTitle: goalJob || "",
        jobText: goalJobDescription || "",
        // Use the name from the full profile for consistency
        userName: userProfile.personalDetails.fullName || userName,
        userGoals: userProfile.goals || {}
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Server responded with an error:", errorData);
      return {
        tailoringScore: 0,
        alignmentAnalysis: "",
        strengths: [],
        improvementAreas: [],
        actionableSuggestions: [],
        error: true,
        message:
          errorData.message ||
          "An unknown error occurred on the server. Please check the API logs.",
        nameOnResume: "", // Default values for new fields
        nameVerificationAlert: false,
        // --- VVV FIX 2 OF 4 VVV ---
        isResume: false,
        isResumeAlert: errorData.message || "An unknown error occurred on the server.",
        // --- ^^^ END OF FIX ^^^ ---
      };
    }

    /* -------------------------------------------------------------- */
    /* 3. Map backend JSON → UI-friendly structure                    */
    /* -------------------------------------------------------------- */
    const result = await response.json(); // { ok, data, validationErrors, ... }
    const validationErrors = result?.validationErrors || [];
    
    // CRITICAL: Check for internal server validation failure (AI failed schema)
    if (!result.ok) {
        console.error("Backend validation error:", result.validationErrors);
        const errorMsg = validationErrors?.map(
            (err: any) => `${err.instancePath || 'Root'} ${err.message}`
        ).join(', ');
        
        return {
            tailoringScore: 0,
            alignmentAnalysis: "",
            strengths: [],
            improvementAreas: [],
            actionableSuggestions: [],
            error: true,
            message: `The AI failed to return a valid analysis. Please try again. (Details: ${errorMsg || 'Unknown validation error'})`,
            nameOnResume: "", // Default values for new fields
            nameVerificationAlert: false,
            // --- VVV FIX 3 OF 4 VVV ---
            isResume: false,
            isResumeAlert: `The AI failed to return a valid analysis. Please try again. (Details: ${errorMsg || 'Unknown validation error'})`,
            // --- ^^^ END OF FIX ^^^ ---
        };
    }
    
    const data = result?.data || {};

    // --- VVV THIS IS THE NEW BLOCK VVV ---
    // CRITICAL: Check if the AI flagged the text as not a resume
    if (data.isResume === false) {
        console.warn("AI flagged text as invalid resume.");
        return {
            tailoringScore: 0,
            alignmentAnalysis: "",
            strengths: [],
            improvementAreas: [],
            actionableSuggestions: [],
            error: true,
            // Use the specific alert message from the AI
            message: data.isResumeAlert || "The provided text does not appear to be a professional resume.", 
            nameOnResume: data.nameOnResume || "",
            nameVerificationAlert: data.nameVerificationAlert || false,
            isResume: false,
            isResumeAlert: data.isResumeAlert || "",
        };
    }
    // --- ^^^ END OF NEW BLOCK ^^^ ---

    // --- DETAILED STRENGTHS LOGIC (FILTER FIX) ---
    const detailedMatches: DetailedMatch[] = data.strongMatches || [];
    const filteredMatches = detailedMatches.filter(isValidMatch); 
    
    let strongMatchCount = 0;
    filteredMatches.forEach(match => {
      if (match.quality === "Strong") strongMatchCount++;
    });

    let strengths: DetailedMatch[] = filteredMatches;

    // Handle the "no job description" case only if filteredMatches is zero
    if (filteredMatches.length === 0 && (!goalJobDescription || goalJobDescription.trim().length === 0)) {
        strengths = (data.skills || []).slice(0, 5).map((skill: string) => ({
            match: skill,
            evidence: 'From resume skills list',
            quality: 'Good',
            reason: 'This is a general skill listed on your resume.'
        }));
    }
    // --- END NEW LOGIC ---

    // Map other fields
    const improvementAreas: ImprovementArea[] = data.improvementAreas || [];
    const actionableSuggestions: ActionableSuggestion[] = data.actionableSuggestions || [];

    const tailoringScore = data.tailoringScore || 0;
    return {
      tailoringScore,
      alignmentAnalysis: `Found ${strongMatchCount} 'Strong' quality matches.`,
      strengths, 
      improvementAreas,
      actionableSuggestions,
      error: false,
      message: validationErrors.length
        ? "Validation issues detected — resume data incomplete."
        : "Resume analysis completed successfully.",
      
      // FINAL MAPPING FOR NEW FIELDS
      nameOnResume: data.nameOnResume || '',
      nameVerificationAlert: data.nameVerificationAlert || false,

      // FINAL MAPPING FOR RESUME VALIDATION
      isResume: data.isResume === undefined ? true : data.isResume, // Default to true if not provided
      isResumeAlert: data.isResumeAlert || '',
    };
  } catch (error) {
    console.error("Failed to fetch from backend:", error);
    return {
      tailoringScore: 0,
      alignmentAnalysis: "",
      strengths: [],
      improvementAreas: [],
      actionableSuggestions: [],
      error: true,
      message:
        "Could not connect to the analysis server. Please ensure it is running and try again.",
      nameOnResume: "",
      nameVerificationAlert: false,
      // --- VVV FIX 4 OF 4 VVV ---
      isResume: false,
      isResumeAlert: "Could not connect to the analysis server. Please ensure it is running and try again.",
      // --- ^^^ END OF FIX ^^^ ---
    };
  }
}