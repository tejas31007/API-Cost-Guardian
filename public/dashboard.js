// --- Security Check ---
const token = localStorage.getItem('token');
if (!token) {
    window.location.href = '/index.html';
}

// --- DOM Elements ---
const projectForm = document.getElementById('project-form');
const projectsTableBody = document.querySelector('#projects-table tbody');
const logoutButton = document.getElementById('logout-button');
const logsContainer = document.getElementById('logs-container');
const logsHeader = document.getElementById('logs-header');
const logsTableBody = document.querySelector('#logs-table tbody');
const testContainer = document.getElementById('test-container');
const testHeader = document.getElementById('test-header');
const testForm = document.getElementById('test-form');
const testEndpointInput = document.getElementById('test-endpoint');
const testResponseOutput = document.getElementById('test-response');

let currentTestProjectId = null;
let currentTestProjectName = null;

// --- API Functions ---
const getProjectLogs = async (projectId, projectName) => { /* ... (no changes) ... */ };

const getProjects = async () => {
    try {
        const res = await fetch('/api/projects', { headers: { 'Authorization': `Bearer ${token}` } });
        if (!res.ok) throw new Error('Could not fetch projects');
        const projects = await res.json();

        projectsTableBody.innerHTML = '';
        projects.forEach(project => {
            const row = projectsTableBody.insertRow();
            row.dataset.projectId = project._id;
            row.dataset.projectName = project.name;
            // --- THIS IS THE CORRECTED LINE ---
            row.innerHTML = `
                <td>${project.name}</td>
                <td><input type="text" value="http://localhost:3000/proxy/${project._id}/" readonly onclick="this.select()"></td>
                <td><button class="test-button">Test</button></td>
            `;
            // ---------------------------------
        });
    } catch (error) {
        console.error(error);
        alert('Session may have expired. Please log in again.');
        logout();
    }
};

const showTestArea = (projectId, projectName) => { /* ... (no changes) ... */ };
projectsTableBody.addEventListener('click', (e) => { /* ... (no changes) ... */ });
testForm.addEventListener('submit', async (e) => { /* ... (no changes) ... */ });
projectForm.addEventListener('submit', async (e) => { /* ... (no changes) ... */ });
const logout = () => { /* ... (no changes) ... */ };
logoutButton.addEventListener('click', logout);
getProjects();

// --- PASTE IN THE UNCHANGED FUNCTIONS HERE ---
async function getProjectLogs(projectId, projectName) {
    const res = await fetch(`/api/projects/${projectId}/logs`, { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await res.json();
    logsHeader.textContent = `Request Logs for "${projectName}"`;
    logsTableBody.innerHTML = '';
    data.logs.forEach(log => {
        const row = logsTableBody.insertRow();
        row.innerHTML = `<td>${new Date(log.timestamp).toLocaleString()}</td><td>${log.path}</td>`;
    });
    logsContainer.classList.remove('hidden');
}
function showTestArea(projectId, projectName) {
    currentTestProjectId = projectId;
    currentTestProjectName = projectName;
    testHeader.textContent = `Test Project: "${projectName}"`;
    testContainer.classList.remove('hidden');
    testEndpointInput.focus();
}
projectsTableBody.addEventListener('click', (e) => {
    const row = e.target.closest('tr');
    if (!row) return;
    const projectId = row.dataset.projectId;
    const projectName = row.dataset.projectName;
    if (e.target.matches('.test-button')) {
        showTestArea(projectId, projectName);
    } else {
        getProjectLogs(projectId, projectName);
    }
});
testForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentTestProjectId) return;
    const endpoint = testEndpointInput.value;
    const url = `/proxy/${currentTestProjectId}${endpoint}`;
    testResponseOutput.textContent = 'Running test...';
    try {
        const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        testResponseOutput.textContent = JSON.stringify(data, null, 2);
        getProjectLogs(currentTestProjectId, currentTestProjectName);
    } catch (error) {
        testResponseOutput.textContent = `Error: ${error.message}`;
    }
});
projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('project-name').value;
    const apiKey = document.getElementById('api-key').value;
    const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ name, apiKey, budget: 10, rateLimit: 60 }),
    });
    if (res.ok) {
        projectForm.reset();
        getProjects();
    } else {
        const data = await res.json();
        alert(`Error: ${data.message}`);
    }
});
function logout() {
    localStorage.removeItem('token');
    window.location.href = '/index.html';
}