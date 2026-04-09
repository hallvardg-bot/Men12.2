const appShell = document.getElementById('appShell');
const screens = [...document.querySelectorAll('.screen')];
const themeChoices = [...document.querySelectorAll('.theme-choice')];
const pointOptions = document.getElementById('pointOptions');
const currentStepTitle = document.getElementById('currentStepTitle');
const currentStepText = document.getElementById('currentStepText');
const pointsList = document.getElementById('pointsList');
const pointsCount = document.getElementById('pointsCount');
const actionType = document.getElementById('actionType');
const actionText = document.getElementById('actionText');
const requirePhoto = document.getElementById('requirePhoto');
const savePointBtn = document.getElementById('savePointBtn');
const clearPinsBtn = document.getElementById('clearPinsBtn');
const finishTrailBtn = document.getElementById('finishTrailBtn');
const toast = document.getElementById('toast');
const countdownText = document.getElementById('countdownText');
const generatorPrompt = document.getElementById('generatorPrompt');
const generatorResult = document.getElementById('generatorResult');
const locateBtn = document.getElementById('locateBtn');
const geoStatus = document.getElementById('geoStatus');

let currentTheme = 'warm';
let pendingMarker = null;
let pendingLatLng = null;
let points = [];
let mapInitialized = false;
let map;
let userMarker = null;
let userCircle = null;
let watchId = null;
const GEOFENCE_RADIUS = 80;

function showScreen(name) {
  screens.forEach(screen => screen.classList.toggle('active', screen.id === `screen-${name}`));
  if (name === 'home') updateCountdown();
  if (name === 'editor') {
    setTimeout(initMap, 50);
    setTimeout(() => map.invalidateSize(), 120);
  }
}

document.addEventListener('click', (event) => {
  const go = event.target.closest('[data-go]');
  if (go) showScreen(go.dataset.go);
});

themeChoices.forEach(choice => {
  choice.addEventListener('click', () => {
    currentTheme = choice.dataset.theme;
    themeChoices.forEach(btn => btn.classList.toggle('selected', btn === choice));
    appShell.classList.remove('theme-warm', 'theme-soft', 'theme-calm');
    appShell.classList.add(`theme-${currentTheme}`);
  });
});

function updateCountdown() {
  const now = new Date();
  const year = now.getMonth() > 4 || (now.getMonth() === 4 && now.getDate() > 20) ? now.getFullYear() + 1 : now.getFullYear();
  const target = new Date(year, 4, 20, 12, 0, 0);
  const diff = Math.max(0, target - now);
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  countdownText.textContent = `${days} dager igjen`;
}
updateCountdown();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), 1800);
}

function initMap() {
  if (mapInitialized) return;
  map = L.map('leafletMap').setView([60.39299, 5.32415], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  map.on('click', (e) => {
    placePendingMarker(e.latlng);
  });

  mapInitialized = true;
}

function markerIcon(number) {
  return L.divIcon({
    className: '',
    html: `<div class="custom-pin"><span>${number}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 24]
  });
}

function placePendingMarker(latlng) {
  if (pendingMarker) map.removeLayer(pendingMarker);
  pendingLatLng = latlng;
  pendingMarker = L.marker(latlng, { icon: markerIcon(points.length + 1) }).addTo(map);
  pointOptions.classList.remove('disabled');
  currentStepTitle.textContent = `Punkt ${points.length + 1}`;
  currentStepText.textContent = `Pin satt på ${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}. Velg hva som skal skje her.`;
  updateGeoStatus();
}

function updateGeoStatus(userLatLng = null) {
  if (!pendingLatLng) {
    geoStatus.textContent = 'Geo fence: velg et punkt for å se avstand.';
    return;
  }

  if (userLatLng) {
    const distance = Math.round(userLatLng.distanceTo(pendingLatLng));
    if (distance <= GEOFENCE_RADIUS) {
      geoStatus.textContent = `Geo fence: du er inne i sonen (${distance} m). Punktet kan låses opp.`;
    } else {
      geoStatus.textContent = `Geo fence: ${distance} m unna punktet. Må innenfor ${GEOFENCE_RADIUS} m.`;
    }
  } else {
    geoStatus.textContent = `Geo fence aktiv på valgt punkt. Radius ${GEOFENCE_RADIUS} m.`;
  }
}

locateBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    showToast('Geolocation støttes ikke i denne nettleseren');
    return;
  }

  navigator.geolocation.getCurrentPosition((position) => {
    const latlng = L.latLng(position.coords.latitude, position.coords.longitude);
    map.setView(latlng, 16);

    if (userMarker) map.removeLayer(userMarker);
    if (userCircle) map.removeLayer(userCircle);

    userMarker = L.circleMarker(latlng, {
      radius: 8,
      color: '#8d3b17',
      weight: 2,
      fillColor: '#fff4e2',
      fillOpacity: 1
    }).addTo(map);

    userCircle = L.circle(latlng, {
      radius: GEOFENCE_RADIUS,
      color: '#ef8428',
      weight: 1,
      fillColor: '#ef8428',
      fillOpacity: 0.12
    }).addTo(map);

    updateGeoStatus(latlng);
    showToast('Fant posisjonen din');
  }, () => {
    showToast('Fikk ikke hentet posisjon');
  }, { enableHighAccuracy: true, timeout: 10000 });
});

savePointBtn.addEventListener('click', () => {
  if (!pendingMarker || !pendingLatLng) {
    showToast('Legg først til en pin i kartet');
    return;
  }

  const point = {
    id: points.length + 1,
    type: actionType.value,
    text: actionText.value.trim() || '(Ingen ekstra tekst)',
    photo: requirePhoto.checked,
    lat: pendingLatLng.lat,
    lng: pendingLatLng.lng,
    marker: pendingMarker
  };

  points.push(point);
  pendingMarker.bindPopup(`Punkt ${point.id}`).openPopup();
  pendingMarker = null;
  pendingLatLng = null;
  actionText.value = '';
  requirePhoto.checked = true;
  pointOptions.classList.add('disabled');
  currentStepTitle.textContent = 'Punkt lagret';
  currentStepText.textContent = 'Vil du legge til flere? Trykk et nytt sted i kartet.';
  renderPoints();
  updateGeoStatus();
  showToast('Punkt lagret');
});

clearPinsBtn.addEventListener('click', () => {
  points.forEach(point => {
    if (point.marker) map.removeLayer(point.marker);
  });
  if (pendingMarker) map.removeLayer(pendingMarker);
  points = [];
  pendingMarker = null;
  pendingLatLng = null;
  pointOptions.classList.add('disabled');
  currentStepTitle.textContent = 'Ingen punkt enda';
  currentStepText.textContent = 'Trykk på kartet for å lage første pin.';
  actionText.value = '';
  renderPoints();
  updateGeoStatus();
  showToast('Turen er nullstilt');
});

function renderPoints() {
  pointsCount.textContent = `${points.length} punkt`;
  if (!points.length) {
    pointsList.className = 'points-list empty-state';
    pointsList.textContent = 'Ingen punkt lagret ennå.';
    return;
  }

  pointsList.className = 'points-list';
  pointsList.innerHTML = points.map(point => `
    <article class="point-item">
      <div class="point-badge">${point.id}</div>
      <div>
        <strong>${labelForType(point.type)}</strong>
        <p>${point.text}</p>
        <small>${point.photo ? 'Må ta bilde når de kommer frem' : 'Ingen bildebekreftelse'}</small><br>
        <small>${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}</small>
      </div>
    </article>
  `).join('');
}

function labelForType(type) {
  if (type === 'video') return 'Video-hint';
  if (type === 'photo') return 'Bildebevis';
  return 'Tekst-hint';
}

finishTrailBtn.addEventListener('click', () => {
  if (!points.length) {
    showToast('Legg til minst ett punkt først');
    return;
  }
  showToast(`Turen er ferdig med ${points.length} punkt`);
});

document.getElementById('generateBtn').addEventListener('click', () => {
  const prompt = generatorPrompt.value.trim();
  const base = prompt || 'Lag en koselig tur med lekeplass, vann og en liten overraskelse til slutt';
  generatorResult.innerHTML = `
    <strong>Forslag til MemoryTrail</strong><br><br>
    1. <strong>Start ved lekeplassen</strong><br>
    Hint: "Første stopp er der latteren alltid starter."<br><br>
    2. <strong>Gå til vannet</strong><br>
    Hint: "Finn benken med utsikt og ta et bilde sammen."<br><br>
    3. <strong>Stopp ved favorittsted for noe godt</strong><br>
    Hint: "Når dere er fremme, venter en liten overraskelse."<br><br>
    <em>Basert på:</em> ${base}
  `;
  showToast('Forslag generert');
});

renderPoints();
