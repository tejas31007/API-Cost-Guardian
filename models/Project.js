const mongoose = require('mongoose');

const ProjectSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
    name: { type: String, required: [true, 'Please add a project name'] },
    apiKey: { type: String, required: [true, 'Please add the API key'] },
    budget: { type: Number, required: true, default: 10 },
    rateLimit: { type: Number, required: true, default: 60 },
    // NEW: The toggle for per-request alerts
    alertOnRequest: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Project', ProjectSchema);