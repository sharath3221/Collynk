const express = require('express');
const router = express.Router();
const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || 'MISSING_KEY'
});

// Mock database fetching (In production, you would fetch all active projects from Supabase here)
// We accept projects from the client for simplicity, or the backend can fetch them.
router.post('/recommend', async (req, res) => {
  try {
    const { userProfile, availableProjects, isTeammateSearch } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in the backend' });
    }

    if (!userProfile || !availableProjects || availableProjects.length === 0) {
      return res.status(400).json({ error: 'userProfile and availableProjects are required' });
    }

    let prompt = '';
    
    if (isTeammateSearch) {
      prompt = `
You are an intelligent teammate matchmaking assistant.
I will provide you with a student's profile and a list of available profiles (other students).
Your goal is to recommend the best teammates for this student based on complementary skills, shared interests, and similar goals.

User Profile:
${JSON.stringify(userProfile, null, 2)}

Available Profiles:
${JSON.stringify(availableProjects, null, 2)}

Return a JSON array of profile IDs that are the best match for this student. Return ONLY the JSON array (e.g. ["uuid-1", "uuid-2"]) without any markdown formatting or explanation. Limit to top 5 recommendations.
`;
    } else {
      prompt = `
You are an intelligent project matchmaking assistant.
I will provide you with a student's profile and a list of available projects.
Your goal is to recommend the best projects for this student based on their skills, interests, and year.

User Profile:
${JSON.stringify(userProfile, null, 2)}

Available Projects:
${JSON.stringify(availableProjects, null, 2)}

Return a JSON array of project IDs that are the best match for this student. Return ONLY the JSON array (e.g. ["uuid-1", "uuid-2"]) without any markdown formatting or explanation. Limit to top 3 recommendations.
`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      }
    });

    const recommendedIds = JSON.parse(response.text);

    res.json({ recommendedProjectIds: recommendedIds });
  } catch (error) {
    console.error('Error generating recommendations:', error);
    res.status(500).json({ error: 'Failed to generate recommendations' });
  }
});

module.exports = router;
