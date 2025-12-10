// ------------------ CONFIG ------------------
const API_URL = "http://localhost:5000/api"; // নিশ্চিত করো backend একই port এ চলছে (5000)

// ------------------ DOM READY ------------------
document.addEventListener('DOMContentLoaded', () => {
  // Show landing or app based on token
  const token = localStorage.getItem('auth-token');
  if (token) {
    showApp();
  } else {
    showAuth('landing-page');
  }

  // Attach handlers (HTML already has onsubmit but safe to attach)
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  if (loginForm) loginForm.onsubmit = (e) => { e.preventDefault(); handleLogin(); };
  if (registerForm) registerForm.onsubmit = (e) => { e.preventDefault(); handleRegister(); };

  // Sidebar links: set active and navigation
  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.addEventListener('click', (ev) => {
      ev.preventDefault();
      document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      // determine destination by text content (matches index.html)
      const text = link.innerText.trim().toLowerCase();
      if (text.includes('dashboard')) navigateTo('dashboard', link);
      else if (text.includes('heatmap')) navigateTo('heatmap', link);
      else if (text.includes('zone')) navigateTo('setup', link);
      else if (text.includes('report')) navigateTo('reports', link);
    });
  });

  // Initialize default heatmap tab only when present
  const defaultHeatmapTab = document.querySelector('.heatmap-tab.active-tab');
  if (defaultHeatmapTab) {
    // don't call here — will be called after showApp() when app shown
  }
});

// ------------------ AUTH UI ------------------
function showAuth(pageId) {
  document.querySelectorAll('.auth-page').forEach(p => p.style.display = 'none');
  const target = document.getElementById(pageId);
  if (!target) return;
  target.style.display = pageId === 'landing-page' ? 'block' : 'flex';
  // hide app container
  document.getElementById('app-container').style.display = 'none';
  document.getElementById('auth-container').style.display = 'block';
}

function showApp() {
  document.getElementById('auth-container').style.display = 'none';
  document.getElementById('app-container').style.display = 'flex';
  // show dashboard by default
  navigateTo('dashboard', document.querySelector('.sidebar-link') || null);
  // initialize heatmap default tab if exists
  const defaultTab = document.querySelector('.heatmap-tab.active-tab');
  if (defaultTab) navigateToHeatmapTab('Library', defaultTab);
  startGraphSimulation();
}

function logout() {
  localStorage.removeItem('auth-token');
  stopGraphSimulation();
  document.getElementById('app-container').style.display = 'none';
  document.getElementById('auth-container').style.display = 'block';
  showAuth('signin-page');
}

// ------------------ REGISTER ------------------
async function handleRegister() {
  const email = document.getElementById('register-email')?.value?.trim();
  const password = document.getElementById('register-password')?.value;

  if (!email || !password) return alert('Email and Password are required.');

  const btn = document.querySelector('#register-form button');
  const prevText = btn ? btn.innerText : null;
  if (btn) btn.innerText = 'Processing...';

  try {
    const res = await fetch(`${API_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const payload = await safeParse(res);
    if (res.ok) {
      alert(payload.msg || 'Registration successful. Please login.');
      showAuth('signin-page');
      document.getElementById('register-form').reset();
    } else {
      console.error('Register failed', res.status, payload);
      alert(payload.msg || 'Registration failed.');
    }
  } catch (err) {
    console.error('Register network error:', err);
    alert('Server connection error. Check backend is running (see console).');
  } finally {
    if (btn) btn.innerText = prevText || 'Register';
  }
}

// ------------------ LOGIN ------------------
async function handleLogin() {
  const email = document.getElementById('login-email')?.value?.trim();
  const password = document.getElementById('login-password')?.value;

  if (!email || !password) return alert('Email and Password are required.');

  const btn = document.querySelector('#login-form button');
  const prevText = btn ? btn.innerText : null;
  if (btn) btn.innerText = 'Logging in...';

  try {
    const res = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const payload = await safeParse(res);

    if (res.ok && payload.token) {
      localStorage.setItem('auth-token', payload.token);
      alert('Login Successful!');
      showApp();
    } else {
      console.error('Login failed', res.status, payload);
      alert(payload.msg || 'Login failed. Check credentials.');
    }
  } catch (err) {
    console.error('Login network error:', err);
    alert('Server connection error. Check backend is running (see console).');
  } finally {
    if (btn) btn.innerText = prevText || 'Sign In';
  }
}

// safe JSON parse
async function safeParse(response) {
  try {
    const text = await response.text();
    return text ? JSON.parse(text) : {};
  } catch (e) {
    return { raw: await response.text().catch(()=>'' ) };
  }
}

// ------------------ NAVIGATION ------------------
function navigateTo(pageId, element) {
  // hide all page-content
  document.querySelectorAll('.page-content').forEach(p => p.style.display = 'none');
  const target = document.getElementById(`page-${pageId}`);
  if (target) target.style.display = 'block';

  // update sidebar active classes (some links may not be provided as element)
  if (element) {
    document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
    element.classList.add('active');
  }

  // update title
  const titles = { dashboard: 'Dashboard', heatmap: 'Heatmap Monitoring', setup: 'Zone Setup', reports: 'Reports' };
  const titleEl = document.getElementById('page-title');
  if (titleEl) titleEl.innerText = titles[pageId] || 'Dashboard';

  // page-specific init
  if (pageId === 'dashboard') {
    // immediate load
    sendAndFetchNoiseData(); // one shot
  }
  if (pageId === 'heatmap') {
    // render heatmap UI
    const defaultTab = document.querySelector('.heatmap-tab.active-tab');
    if (defaultTab) navigateToHeatmapTab('Library', defaultTab);
    else {
      const libTab = document.querySelector('.heatmap-tab');
      if (libTab) navigateToHeatmapTab('Library', libTab);
    }
  }
}

// ------------------ DASHBOARD & GRAPH ------------------
let graphInterval = null;
const pointCount = 50;
let dataPoints = new Array(pointCount).fill(40);
const ALERT_THRESHOLD = 200;

async function sendAndFetchNoiseData() {
  // Simulate sensor data post then fetch logs
  try {
    // create simulated dbLevel
    const base = Math.random() * 30 + 30; // 30..60
    const spike = Math.random() > 0.9 ? 45 : 0;
    const dbLevel = Math.min(Math.round(base + spike), 100);

    // POST simulated
    await fetch(`${API_URL}/noise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dbLevel, zone: 'Library' })
    }).catch(e => console.warn('Post noise failed', e));

    // GET logs
    const res = await fetch(`${API_URL}/noise`);
    if (!res.ok) throw new Error('Failed to fetch noise logs');
    const logs = await res.json();

    if (Array.isArray(logs) && logs.length > 0) {
      const rawData = logs.map(l => Number(l.dbLevel) || 0);
      // pad if needed
      while (rawData.length < pointCount) rawData.unshift(40);
      dataPoints = rawData.slice(-pointCount);
      const latest = dataPoints[dataPoints.length - 1];
      updateDashboardVisuals(latest, dataPoints);
      drawBarChart(dataPoints);
    }
  } catch (err) {
    console.error('Data flow error:', err);
    // keep previous graph; no user alert to avoid noisy popups
  }
}

function updateDashboardVisuals(db, allData) {
  const alertBox = document.getElementById('priority-alert-box');
  const activeAlertsCount = document.getElementById('active-alerts-count');
  const alertDbDisplay = document.getElementById('alert-db-display');
  const alertSound = document.getElementById('alert-sound-type');
  const alertAction = document.getElementById('alert-action');

  if (!alertBox || !activeAlertsCount || !alertDbDisplay) return;

  if (db >= ALERT_THRESHOLD) {
    alertBox.style.display = 'flex';
    alertDbDisplay.innerHTML = `${db.toFixed(1)} dB <span class="text-base font-normal text-gray-600">(Threshold: ${ALERT_THRESHOLD} dB)</span>`;
    if (alertSound) alertSound.innerText = 'Loud Human Speech';
    if (alertAction) alertAction.innerText = 'Email Sent to Security';
    activeAlertsCount.innerText = '1';
  } else {
    alertBox.style.display = 'none';
    activeAlertsCount.innerText = '0';
  }
}

function drawBarChart(graphData) {
  const container = document.getElementById('bar-chart-container');
  if (!container) return;
  container.innerHTML = ''; // clear

  const count = graphData.length || 1;
  const barWidth = 100 / count;

  graphData.forEach(db => {
    const bar = document.createElement('div');
    bar.className = 'bar-chart-bar shadow-sm';
    const heightPercent = Math.min(db * 1.2, 100);
    bar.style.width = `${barWidth - 0.5}%`;
    bar.style.height = `${heightPercent}%`;
    bar.style.marginRight = '1px';
    bar.style.flex = `0 0 ${barWidth - 0.5}%`;
    bar.style.display = 'inline-block';
    bar.style.verticalAlign = 'bottom';
    // color
    bar.style.backgroundColor = (db >= 80) ? '#ef4444' : '#3b82f6';
    container.appendChild(bar);
  });

  // ensure container display flex/align bottom
  container.style.display = 'flex';
  container.style.alignItems = 'flex-end';
  container.style.gap = '2px';
}

// start/stop graph simulation
function startGraphSimulation() {
  if (graphInterval) clearInterval(graphInterval);
  // immediate run then interval
  sendAndFetchNoiseData();
  graphInterval = setInterval(sendAndFetchNoiseData, 3000); // 3s
}
function stopGraphSimulation() {
  if (graphInterval) {
    clearInterval(graphInterval);
    graphInterval = null;
  }
}

// ------------------ HEATMAP ------------------
const zoneData = {
  Library: [
    { name: "Quiet Zone A", db: 13, threshold: 50, status: "CALM", color: 'green', top: '30%', left: '35%' },
    { name: "Reading Area B", db: 96, threshold: 60, status: "ALERT", color: 'red', top: '55%', left: '60%' },
    { name: "Study Room C", db: 48, threshold: 55, status: "NORMAL", color: 'yellow', top: '70%', left: '45%' },
  ],
  Classroom: [
    { name: "Front Row", db: 58, threshold: 65, status: "NORMAL", color: 'yellow', top: '25%', left: '50%' },
    { name: "Back Row", db: 42, threshold: 65, status: "CALM", color: 'green', top: '75%', left: '20%' },
  ],
  Lab: [
    { name: "PC Station 1", db: 7, threshold: 60, status: "CALM", color: 'green', top: '50%', left: '50%' },
    { name: "Server Rack", db: 70, threshold: 70, status: "NORMAL", color: 'yellow', top: '15%', left: '80%' },
  ]
};

function navigateToHeatmapTab(tabName, element) {
  // tabs style
  document.querySelectorAll('.heatmap-tab').forEach(t => {
    t.classList.remove('active-tab', 'bg-blue-600', 'text-white', 'font-semibold', 'border-b-2', 'border-blue-600');
    t.classList.add('text-gray-600', 'font-medium', 'hover:text-blue-600');
  });
  element.classList.remove('text-gray-600', 'font-medium', 'hover:text-blue-600');
  element.classList.add('active-tab', 'bg-blue-600', 'text-white', 'font-semibold', 'border-b-2', 'border-blue-600');

  const floorPlanContainer = document.getElementById('heatmap-floor-plan-container');
  const liveNoisePanel = document.getElementById('live-noise-panel');
  const currentZone = zoneData[tabName] || [];

  if (floorPlanContainer) {
    // base overlay label
    floorPlanContainer.innerHTML = `<h3 class="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-2xl font-light text-gray-300 pointer-events-none">${tabName} Floor Plan</h3>`;
    currentZone.forEach(sensor => {
      const spot = document.createElement('div');
      spot.className = 'heat-spot ' + (sensor.color === 'red' ? 'high' : (sensor.color === 'yellow' ? 'medium' : 'low'));
      spot.style.top = sensor.top;
      spot.style.left = sensor.left;
      spot.title = `${sensor.name}: ${sensor.db} dB`;
      floorPlanContainer.appendChild(spot);

      // small node for tooltip / icon
      const node = document.createElement('div');
      node.className = 'sensor-node-icon';
      node.style.top = sensor.top;
      node.style.left = sensor.left;
      node.title = `${sensor.name}: ${sensor.db} dB`;
      floorPlanContainer.appendChild(node);
    });
  }

  if (liveNoisePanel) {
    liveNoisePanel.innerHTML = currentZone.map(sensor => {
      const statusText = sensor.status === 'ALERT' ? 'ALERT 🚨' : (sensor.status === 'HIGH' ? 'HIGH ⚠️' : 'CALM ✅');
      const statusColor = sensor.color === 'red' ? 'text-red-600' : (sensor.color === 'green' ? 'text-green-600' : 'text-amber-600');
      return `
        <div class="p-3 rounded-lg border border-gray-200">
          <div class="text-sm text-gray-600">${sensor.name} (Threshold: ${sensor.threshold} dB)</div>
          <div class="flex justify-between items-center mt-1">
            <div class="text-2xl font-bold text-gray-900">${sensor.db} dB</div>
            <div class="text-sm font-semibold ${statusColor}">${statusText}</div>
          </div>
        </div>
      `;
    }).join('');
  }
} 

