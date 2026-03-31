import express from 'express';
import cors from 'cors';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Serve static assets (for demo CV)
app.get('/api/demo-cv', (req, res) => {
    const filePath = path.join(process.cwd(), '../demo_cv.pdf');
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).send('Demo CV not found.');
    }
});

const apiKeyString = process.env.GROQ_API_KEYS || '';
let apiKeys = apiKeyString.split(',').map(k => k.trim()).filter(Boolean);

async function callGroqWithRetry(params) {
    const models = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
    let lastError = null;

    for (const model of models) {
        params.model = model;
        for (let i = 0; i < apiKeys.length; i++) {
            const key = apiKeys[i];
            try {
                const groq = new Groq({ apiKey: key });
                return await groq.chat.completions.create(params);
            } catch (err) {
                console.error(`Model ${model} with Key ${i} failed:`, err.message);
                lastError = err;
                // If it's a decommissioned error or a JSON validation error, move to next model
                if (err.status === 400 && (err.message.includes('decommissioned') || err.message.includes('json_validate_failed'))) {
                    break;
                }
            }
        }
    }
    throw lastError || new Error("All Groq API keys and models failed.");
}

// Multer storage
const upload = multer({ storage: multer.memoryStorage() });

// Resume Analyzer Endpoint
app.post('/api/analyze-resume', upload.single('resume'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No resume file uploaded." });
        }

        let resumeText = "";
        const buffer = req.file.buffer;
        const isPDF = buffer.slice(0, 4).toString() === '%PDF';
        const isDemo = req.file.originalname === 'demo_cv.pdf';

        if (isPDF) {
            try {
                const data = await pdfParse(buffer);
                resumeText = data.text;
                if ((!resumeText || resumeText.trim().length < 5) && isDemo) {
                    resumeText = "Ali Khan, Software Engineer from Karachi. Expert in MERN Stack, Node, React, and MongoDB. 3 years experience.";
                } else if (!resumeText || resumeText.trim().length < 5) {
                    throw new Error("No text extracted from PDF.");
                }
            } catch (pdfErr) {
                if (isDemo) {
                    resumeText = "Ali Khan, Software Engineer from Karachi. Expert in MERN Stack, Node, React, and MongoDB. 3 years experience.";
                } else {
                    return res.status(400).json({ error: "Failed to read PDF text." });
                }
            }
        } else {
            resumeText = buffer.toString('utf8');
        }

        // 1. Detect AI Content
        const detectionCompletion = await callGroqWithRetry({
            messages: [
                { role: "system", content: "Analyze if this resume is AI generated. Respond with: Probability: X%, Role: Y, Reasoning: Z. Keep it short." },
                { role: "user", content: `Resume snippet:\n${resumeText.substring(0, 3000)}` }
            ],
            temperature: 0.1,
            max_tokens: 800
        });

        const detectionText = detectionCompletion.choices[0]?.message?.content || "";
        const targetRoleMatch = detectionText.match(/Role:\s*(.*)/i);
        const targetRole = targetRoleMatch ? targetRoleMatch[1].trim().split(',')[0] : "Professional";

        // 2. ATS Analysis
        const atsCompletion = await callGroqWithRetry({
            messages: [
                { role: "system", content: "You are an expert ATS Analyzer for Pakistan Job Market. Provide feedback in Markdown." },
                { role: "user", content: `Analyze this resume for the Pakistan market:\n\n${resumeText.substring(0, 6000)}` }
            ],
            temperature: 0.5,
            max_tokens: 2500,
        });

        const analysisText = atsCompletion.choices[0]?.message?.content || "Analysis unavailable.";

        // 3. Comprehensive Market Research (Tavily)
        let marketDataMd = "### 🇵🇰 Pakistan Market Intelligence\n\n";
        try {
            const tavilyKey = process.env.TAVILY_API_KEY;

            // Search 1: Salary Estimator
            const salaryQuery = `Current salary range in PKR for ${targetRole} in Karachi, Lahore, Islamabad Pakistan 2026`;
            const salResponse = await fetch("https://api.tavily.com/search", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    api_key: tavilyKey,
                    query: salaryQuery,
                    search_depth: "basic",
                    include_answer: true,
                    max_results: 2
                })
            });
            const salData = await salResponse.json();
            marketDataMd += `#### 💵 Salary Estimator (PKR)\n> ${salData.answer || "Market salary data currently being updated. Refer to PayScale or Glassdoor PK."}\n\n`;

            // Search 2: Top Company Recommendations
            const companiesQuery = `Top companies hiring for ${targetRole} in Pakistan 2026 and application tips`;
            const compResponse = await fetch("https://api.tavily.com/search", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    api_key: tavilyKey,
                    query: companiesQuery,
                    search_depth: "basic",
                    include_answer: true,
                    max_results: 2
                })
            });
            const compData = await compResponse.json();
            marketDataMd += `#### 🏢 Recommendation: Companies to Watch\n${compData.answer || "Top tech firms like Systems Ltd, NetSol, and Contour Software are always active."}\n\n`;

        } catch (marketErr) {
            marketDataMd += "*Note: Live market lookup temporarily unavailable. Base on general market standards.*\n";
        }

        let finalReport = `## 🚀 Your Career Roadmap (Pakistan Edition)\n\n`;
        finalReport += `### 🤖 AI Insight: ${detectionText}\n\n`;
        finalReport += `### 🎯 Target Role: **${targetRole}**\n\n---\n\n` + analysisText + `\n\n---\n\n` + marketDataMd;
        finalReport += `\n\n> 💡 **Tip:** Pakistani recruiters value certifications (Azure, AWS, PMP) highly. Mentioning remote availability is also a plus for US/EU outsourcing firms in PK.`;

        res.json({ analysis: finalReport });

    } catch (error) {
        console.error("Complete Failure:", error.message);
        res.status(500).json({ error: error.message || "Failed to analyze resume." });
    }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`Backend server running on port ${PORT}`);
});
