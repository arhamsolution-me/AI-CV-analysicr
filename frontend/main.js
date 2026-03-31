import { createIcons, icons } from 'lucide';
import { marked } from 'marked';

// Initialize Icons
createIcons({ icons });

// Global State
const API_URL = 'http://localhost:4000/api';
let selectedFile = null;

// =======================
// Resume ATS Logic
// =======================
const dropZone = document.getElementById('drop-zone');
const resumeInput = document.getElementById('resume-input');
const analyzeBtn = document.getElementById('analyze-btn');
const fileSelectedDisplay = document.getElementById('selected-file');
const fileNameDisplay = document.getElementById('file-name');
const removeFileBtn = document.getElementById('remove-file');
const resumeResults = document.getElementById('resume-results');
const resumeLoading = document.getElementById('resume-loading');
const loadingText = document.getElementById('loading-text');
const resultContainer = document.getElementById('result-container');
const loadDemoBtn = document.getElementById('load-demo-btn');

dropZone.addEventListener('click', () => resumeInput.click());

loadDemoBtn.addEventListener('click', async () => {
    try {
        loadDemoBtn.innerText = "Loading...";
        const response = await fetch(`${API_URL}/demo-cv`);
        if (!response.ok) throw new Error("Could not find demo CV on server.");
        const blob = await response.blob();
        const file = new File([blob], "demo_cv.pdf", { type: 'application/pdf' });
        handleFileSelect(file);
    } catch (err) {
        alert("Demo Error: " + err.message);
    } finally {
        loadDemoBtn.innerText = "Load Demo CV";
    }
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files.length) {
    handleFileSelect(e.dataTransfer.files[0]);
  }
});

resumeInput.addEventListener('change', (e) => {
  if (e.target.files.length) {
    handleFileSelect(e.target.files[0]);
  }
});

function handleFileSelect(file) {
  selectedFile = file;
  fileNameDisplay.textContent = file.name;
  dropZone.style.display = 'none';
  fileSelectedDisplay.style.display = 'flex';
  analyzeBtn.disabled = false;
  
  // Hide results from previous analysis
  resultContainer.classList.add('hidden');
}

removeFileBtn.addEventListener('click', () => {
  selectedFile = null;
  resumeInput.value = '';
  dropZone.style.display = 'block';
  fileSelectedDisplay.style.display = 'none';
  analyzeBtn.disabled = true;
  resultContainer.classList.add('hidden');
});

analyzeBtn.addEventListener('click', async () => {
  if (!selectedFile) return;
  
  // Show the outer container
  resultContainer.classList.remove('hidden');
  
  resumeResults.classList.add('hidden');
  resumeLoading.classList.remove('hidden');
  loadingText.innerText = "🔍 Researching Local Salaries & Top Companies in Pakistan...";
  analyzeBtn.disabled = true;

  const formData = new FormData();
  formData.append('resume', selectedFile);

  try {
    const response = await fetch(`${API_URL}/analyze-resume`, {
      method: 'POST',
      body: formData
    });
    
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    
    resumeResults.innerHTML = marked.parse(data.analysis);
  } catch (error) {
    resumeResults.innerHTML = `<div class="empty" style="color:#ff6b6b; padding: 2rem; border: 1px dashed #ff6b6b; border-radius: 8px;">
        <h3>⚠️ Analysis Issue</h3>
        <p>${error.message}</p>
        <p style="font-size: 0.9rem; margin-top: 10px; color: #aaa;">Try uploading a valid PDF or check your API keys.</p>
    </div>`;
  } finally {
    createIcons({ icons });
    resumeLoading.classList.add('hidden');
    resumeResults.classList.remove('hidden');
    analyzeBtn.disabled = false;
  }
});

