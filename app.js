const STORAGE_KEY = 'tlakapp-mjerenja';

const form = document.querySelector('#measurement-form');
const historyList = document.querySelector('#history-list');
const emptyState = document.querySelector('#empty-state');
const count = document.querySelector('#measurement-count');
const message = document.querySelector('#form-message');
const currentDate = document.querySelector('#current-date');
const recentToggle = document.querySelector('#recent-toggle');
const recentPanel = document.querySelector('#recent-panel');
const recentList = document.querySelector('#recent-list');
const contactForm = document.querySelector('#contact-form');
const contactEmail = document.querySelector('#contact-email');
const contactList = document.querySelector('#contact-list');
const contactMessage = document.querySelector('#contact-message');
const exportButton = document.querySelector('#export-button');
const tableToggle = document.querySelector('#table-toggle');
const tablePanel = document.querySelector('#table-panel');
const tableBody = document.querySelector('#measurements-table-body');
const remindersForm = document.querySelector('#reminders-form');
const reminderMessage = document.querySelector('#reminder-message');
const reminderAlert = document.querySelector('#reminder-alert');
const highPressureModal = document.querySelector('#high-pressure-modal');
const closeWarning = document.querySelector('#close-warning');
const acknowledgeWarning = document.querySelector('#acknowledge-warning');

function učitajKontakte() {
  try {
    const kontakti = JSON.parse(localStorage.getItem('tlakapp-kontakti') || '[]');
    return Array.isArray(kontakti) ? kontakti : [];
  } catch { return []; }
}

function učitajPodsjetnike() {
  try { return JSON.parse(localStorage.getItem('tlakapp-podsjetnici') || '{}'); } catch { return {}; }
}

function provjeriPodsjetnik() {
  const podsjetnici = učitajPodsjetnike();
  const sada = new Date();
  const sat = String(sada.getHours()).padStart(2, '0');
  const minuta = String(sada.getMinutes()).padStart(2, '0');
  const danas = sada.toISOString().slice(0, 10);
  for (const naziv of ['morning', 'evening']) {
    if (!podsjetnici[`${naziv}Enabled`] || podsjetnici[`${naziv}Time`] !== `${sat}:${minuta}` || podsjetnici[`${naziv}Last`] === danas) continue;
    podsjetnici[`${naziv}Last`] = danas;
    localStorage.setItem('tlakapp-podsjetnici', JSON.stringify(podsjetnici));
    const tekst = `Vrijeme je za ${naziv === 'morning' ? 'jutarnje' : 'večernje'} mjerenje tlaka.`;
    reminderAlert.hidden = false;
    reminderAlert.textContent = `⏰ ${tekst}`;
    if ('Notification' in window && Notification.permission === 'granted') new Notification('TlakApp podsjetnik', { body: tekst });
  }
}

function prikažiKontakte() {
  contactList.innerHTML = učitajKontakte().map((email) => `<div class="contact-item"><span>${email}</span><button class="remove-contact" type="button" data-email="${email}">Ukloni</button></div>`).join('');
  contactList.querySelectorAll('.remove-contact').forEach((button) => {
    button.addEventListener('click', () => {
      const kontakti = učitajKontakte().filter((email) => email !== button.dataset.email);
      localStorage.setItem('tlakapp-kontakti', JSON.stringify(kontakti));
      prikažiKontakte();
    });
  });
}

function učitajMjerenja() {
  try {
    const spremljeno = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(spremljeno) ? spremljeno : [];
  } catch {
    return [];
  }
}

function formatirajDatum(iso) {
  const datum = new Date(iso);
  return {
    datum: datum.toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    vrijeme: datum.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' })
  };
}

function kategorizirajTlak(sistolički, dijastolički) {
  if (sistolički < 90 || dijastolički < 60) return { naziv: 'Nizak', klasa: 'category-low' };
  if (sistolički >= 140 || dijastolički >= 90) return { naziv: 'Visok', klasa: 'category-high' };
  if (sistolički >= 120 || dijastolički >= 80) return { naziv: 'Povišen', klasa: 'category-elevated' };
  return { naziv: 'Uobičajen', klasa: 'category-normal' };
}

function htmlMjerenja(mjerenja) {
  return mjerenja.map((mjerenje) => {
    const vrijeme = formatirajDatum(mjerenje.izmjereno);
    const kategorija = kategorizirajTlak(mjerenje.sistolički, mjerenje.dijastolički);
    return `<article class="history-item">
      <div class="history-date"><strong>${vrijeme.datum}</strong>${vrijeme.vrijeme}<span class="category-badge ${kategorija.klasa}">${kategorija.naziv}</span></div>
      <div><span class="history-label">Gornji</span><span class="history-value">${mjerenje.sistolički}<small>mmHg</small></span></div>
      <div><span class="history-label">Donji</span><span class="history-value">${mjerenje.dijastolički}<small>mmHg</small></span></div>
      <div><span class="history-label">Puls</span><span class="history-value">${mjerenje.puls}<small>/min</small></span></div>
    </article>`;
  }).join('');
}

function prikažiPovijest() {
  const mjerenja = učitajMjerenja().sort((a, b) => new Date(b.izmjereno) - new Date(a.izmjereno));
  count.textContent = `${mjerenja.length} ${mjerenja.length === 1 ? 'mjerenje' : 'mjerenja'}`;
  emptyState.hidden = mjerenja.length > 0;
  historyList.innerHTML = htmlMjerenja(mjerenja);
  recentList.innerHTML = htmlMjerenja(mjerenja.slice(0, 5));
  tableBody.innerHTML = mjerenja.map((mjerenje) => {
    const vrijeme = formatirajDatum(mjerenje.izmjereno);
    const kategorija = kategorizirajTlak(mjerenje.sistolički, mjerenje.dijastolički);
    return `<tr><td>${vrijeme.datum}</td><td>${vrijeme.vrijeme}</td><td>${mjerenje.sistolički} mmHg</td><td>${mjerenje.dijastolički} mmHg</td><td>${mjerenje.puls}/min</td><td><span class="category-badge ${kategorija.klasa}">${kategorija.naziv}</span></td></tr>`;
  }).join('');
}

function cijeliBroj(vrijednost) {
  return Number.isInteger(Number(vrijednost)) ? Number(vrijednost) : null;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  message.textContent = '';
  const podaci = new FormData(form);
  const sistolički = cijeliBroj(podaci.get('systolic'));
  const dijastolički = cijeliBroj(podaci.get('diastolic'));
  const puls = cijeliBroj(podaci.get('pulse'));

  if (sistolički === null || sistolički < 70 || sistolički > 250) message.textContent = 'Gornji tlak mora biti cijeli broj od 70 do 250.';
  else if (dijastolički === null || dijastolički < 40 || dijastolički > 150) message.textContent = 'Donji tlak mora biti cijeli broj od 40 do 150.';
  else if (sistolički <= dijastolički) message.textContent = 'Nemoguće mjerenje: gornji tlak mora biti veći od donjeg tlaka.';
  else if (puls === null || puls < 30 || puls > 220) message.textContent = 'Puls mora biti cijeli broj od 30 do 220.';
  else {
    const mjerenja = učitajMjerenja();
    mjerenja.push({ sistolički, dijastolički, puls, izmjereno: new Date().toISOString() });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mjerenja));
    form.reset();
    prikažiPovijest();
    const povišenTlak = sistolički >= 140 || dijastolički >= 90;
    message.className = `form-message ${povišenTlak ? 'warning-message' : 'success-message'}`;
    message.textContent = povišenTlak
      ? '⚠ Tlak je 140/90 ili viši. Javite se svom liječniku.'
      : 'Mjerenje je spremljeno.';
    if (povišenTlak) {
      highPressureModal.hidden = false;
      acknowledgeWarning.focus();
    }
    setTimeout(() => { message.textContent = ''; message.className = 'form-message'; }, 5000);
  }
});

function zatvoriUpozorenje() {
  highPressureModal.hidden = true;
}

closeWarning.addEventListener('click', zatvoriUpozorenje);
acknowledgeWarning.addEventListener('click', zatvoriUpozorenje);
highPressureModal.addEventListener('click', (event) => {
  if (event.target === highPressureModal) zatvoriUpozorenje();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !highPressureModal.hidden) zatvoriUpozorenje();
});

recentToggle.addEventListener('click', () => {
  const otvoreno = recentToggle.getAttribute('aria-expanded') === 'true';
  recentToggle.setAttribute('aria-expanded', String(!otvoreno));
  recentPanel.hidden = otvoreno;
  recentToggle.textContent = otvoreno ? 'Zadnjih 5 mjerenja' : 'Sakrij zadnjih 5';
});

tableToggle.addEventListener('click', () => {
  const otvoreno = tableToggle.getAttribute('aria-expanded') === 'true';
  tableToggle.setAttribute('aria-expanded', String(!otvoreno));
  tablePanel.hidden = otvoreno;
  tableToggle.textContent = otvoreno ? 'Otvori tablicu' : 'Sakrij tablicu';
});

contactForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const email = contactEmail.value.trim().toLowerCase();
  const kontakti = učitajKontakte();
  contactMessage.className = 'contact-message';
  if (!contactForm.checkValidity()) contactMessage.textContent = 'Unesite ispravnu email adresu.';
  else if (kontakti.includes(email)) contactMessage.textContent = 'Ovaj kontakt je već spremljen.';
  else {
    kontakti.push(email);
    localStorage.setItem('tlakapp-kontakti', JSON.stringify(kontakti));
    contactForm.reset();
    contactMessage.className = 'contact-message success';
    contactMessage.textContent = 'Kontakt je spremljen.';
    prikažiKontakte();
  }
});

remindersForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const podsjetnici = {
    morningEnabled: document.querySelector('#morning-enabled').checked,
    morningTime: document.querySelector('#morning-time').value,
    eveningEnabled: document.querySelector('#evening-enabled').checked,
    eveningTime: document.querySelector('#evening-time').value
  };
  localStorage.setItem('tlakapp-podsjetnici', JSON.stringify(podsjetnici));
  if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  reminderMessage.className = 'contact-message success';
  reminderMessage.textContent = 'Podsjetnici su spremljeni.';
});

exportButton.addEventListener('click', () => {
  const mjerenja = učitajMjerenja().sort((a, b) => new Date(a.izmjereno) - new Date(b.izmjereno));
  const redci = [
    ['Datum', 'Vrijeme', 'Gornji tlak (mmHg)', 'Donji tlak (mmHg)', 'Puls (otkucaja/min)'],
    ...mjerenja.map((mjerenje) => {
      const vrijeme = formatirajDatum(mjerenje.izmjereno);
      return [vrijeme.datum, vrijeme.vrijeme, mjerenje.sistolički, mjerenje.dijastolički, mjerenje.puls];
    })
  ];
  const csv = `\uFEFF${redci.map((redak) => redak.map((vrijednost) => `"${String(vrijednost).replaceAll('"', '""')}"`).join(';')).join('\n')}`;
  const poveznica = document.createElement('a');
  poveznica.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  poveznica.download = `tlakapp-mjerenja-${new Date().toISOString().slice(0, 10)}.csv`;
  poveznica.click();
  URL.revokeObjectURL(poveznica.href);
});

currentDate.textContent = new Date().toLocaleDateString('hr-HR', { weekday: 'short', day: 'numeric', month: 'short' });
prikažiPovijest();
prikažiKontakte();
const spremljeniPodsjetnici = učitajPodsjetnike();
document.querySelector('#morning-enabled').checked = Boolean(spremljeniPodsjetnici.morningEnabled);
document.querySelector('#evening-enabled').checked = Boolean(spremljeniPodsjetnici.eveningEnabled);
if (spremljeniPodsjetnici.morningTime) document.querySelector('#morning-time').value = spremljeniPodsjetnici.morningTime;
if (spremljeniPodsjetnici.eveningTime) document.querySelector('#evening-time').value = spremljeniPodsjetnici.eveningTime;
setInterval(provjeriPodsjetnik, 30000);
