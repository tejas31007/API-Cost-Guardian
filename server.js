require('dotenv').config();
const express = require('express');
const axios = require('axios');
const path = require('path');
const connectDB = require('./database');
const userRoutes = require('./routes/userRoutes');
const projectRoutes = require('./routes/projectRoutes');
const { protect } = require('./middleware/authMiddleware');
const Project = require('./models/Project');
const RequestLog = require('./models/RequestLog');

connectDB();
const app = express();
const PORT = 3000;

const BASE_URL = "https://api.openweathermap.org/data/2.5";
const COST_PER_REQUEST = 0.001;
let budgetAlertedProjects = new Set();
let rateLimitAlertedProjects = new Set(); // For rate limit alerts

// --- Feature Setups ---
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const apiCache = new Map(); // For Caching
const rateLimitTracker = new Map(); // For Rate Limiting

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);

app.use('/proxy/:projectId', protect, async (req, res) => {
    try {
        const { projectId } = req.params;
        const project = await Project.findById(projectId);

        if (!project || project.user.toString() !== req.user.id) {
            return res.status(404).json({ message: 'Project not found' });
        }

        // --- 1. RATE LIMITING LOGIC (With Alerts) ---
        const now = Date.now();
        const windowStart = now - 60000; // 1 minute window
        let requestData = rateLimitTracker.get(projectId) || { count: 0, startTime: now };

        if (requestData.startTime < windowStart) {
            requestData = { count: 0, startTime: now };
            rateLimitAlertedProjects.delete(projectId); // Reset alert status for the new minute
        }

        if (requestData.count >= project.rateLimit) {
            // Send Discord Alert for Rate Limit
            if (!rateLimitAlertedProjects.has(projectId)) {
                const alertMessage = `🚦 RATE LIMIT ALERT: Project "${project.name}" has exceeded its limit of ${project.rateLimit} requests per minute. New requests are being blocked.`;
                const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
                if (webhookUrl) {
                    axios.post(webhookUrl, { content: alertMessage });
                    console.log("!!!!!!!!!! RATE LIMIT DISCORD ALERT SENT! !!!!!!!!!!");
                }
                rateLimitAlertedProjects.add(projectId);
            }

            console.log(`RATE LIMIT EXCEEDED for project "${project.name}"`);
            return res.status(429).json({ message: `Rate limit of ${project.rateLimit} requests per minute exceeded.` });
        }
        requestData.count++;
        rateLimitTracker.set(projectId, requestData);
        // --- End Rate Limiting ---

        // --- 2. CACHE CHECK (The Treasurer) ---
        const cacheKey = `${projectId}${req.path}${JSON.stringify(req.query)}`;
        if (apiCache.has(cacheKey)) {
            const cachedItem = apiCache.get(cacheKey);
            if (Date.now() - cachedItem.timestamp < CACHE_DURATION_MS) {
                console.log(`CACHE HIT! Serving response for project "${project.name}".`);
                return res.json(cachedItem.data);
            }
        }
        console.log(`CACHE MISS! Making a real API call for project "${project.name}".`);
        // --- End Cache Check ---

        // --- 3. BUDGET & ALERT LOGIC (Gatekeeper & Watchtower) ---
        const requestCount = await RequestLog.countDocuments({ project: projectId });
        const currentCost = requestCount * COST_PER_REQUEST;

        if (currentCost >= project.budget) {
            if (!budgetAlertedProjects.has(projectId)) {
                const alertMessage = `🚨 BUDGET EXCEEDED & BLOCKED: Project "${project.name}" has hit its budget of $${project.budget}. New requests are now blocked.`;
                const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
                if (webhookUrl) {
                    axios.post(webhookUrl, { content: alertMessage });
                    console.log("!!!!!!!!!! BUDGET DISCORD ALERT SENT! !!!!!!!!!!");
                }
                budgetAlertedProjects.add(projectId);
            }
            console.log(`BUDGET EXCEEDED: Blocking request for project "${project.name}".`);
            return res.status(429).json({ message: `Budget limit of $${project.budget} has been reached.` });
        }
        // --- End Budget Logic ---

        // --- 4. LOG & FORWARD REQUEST ---
        const log = new RequestLog({ user: req.user.id, project: projectId, path: req.path });
        await log.save();

        const params = { ...req.query, appid: project.apiKey };
        const response = await axios.get(`${BASE_URL}${req.path}`, { params });

        // --- 5. STORE IN CACHE ---
        apiCache.set(cacheKey, { data: response.data, timestamp: Date.now() });

        res.status(response.status).json(response.data);

    } catch (error) {
        console.error("A critical error occurred in the proxy:", error);
        res.status(500).json({ message: 'Proxy server error' });
    }
});

app.listen(PORT, () => {
    console.log(`Full backend is running on http://localhost:${PORT}`);
});