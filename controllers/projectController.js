const Project = require('../models/Project');
const RequestLog = require('../models/RequestLog');

const COST_PER_REQUEST = 0.001;

const createProject = async (req, res) => {
    const { name, apiKey, budget, rateLimit } = req.body; // Add rateLimit
    if (!name || !apiKey || !budget || !rateLimit) {
        return res.status(400).json({ message: 'Please provide name, apiKey, budget, and rateLimit' });
    }

    const project = await Project.create({ name, apiKey, budget, rateLimit, user: req.user.id }); // Add rateLimit
    res.status(201).json(project);
};

const getProjects = async (req, res) => {
    const projects = await Project.find({ user: req.user.id });
    res.json(projects);
};

const getProjectLogs = async (req, res) => {
    try {
        const logs = await RequestLog.find({ project: req.params.id, user: req.user.id }).sort({ timestamp: -1 });
        const totalRequests = logs.length;
        const estimatedCost = totalRequests * COST_PER_REQUEST;
        res.json({ logs, totalRequests, estimatedCost });
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};



module.exports = { createProject, getProjects, getProjectLogs };