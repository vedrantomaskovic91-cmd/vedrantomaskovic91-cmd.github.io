#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline/promises');
const { stdin: input, stdout: output } = require('node:process');

const DATA_FILE = path.join(__dirname, 'PovijestTlaka.txt');

function učitajMjerenja() {
  if (!fs.existsSync(DATA_FILE)) return [];

  const sadržaj = fs.readFileSync(DATA_FILE, 'utf8').trim();
  if (!sadržaj) return [];

  try {
    const mjerenja = JSON.parse(sadržaj);
    if (!Array.isArray(mjerenja)) throw new Error('podaci nisu lista');
    return mjerenja;
  } catch (greška) {
    throw new Error(`Nije moguće pročitati povijest mjerenja: ${greška.message}`);
  }
}

function spremiMjerenja(mjerenja) {
  fs.writeFileSync(DATA_FILE, `${JSON.stringify(mjerenja, null, 2)}\n`, 'utf8');
}

function opcija(args, naziv) {
  const indeks = args.indexOf(naziv);
  return indeks === -1 ? undefined : args[indeks + 1];
}

function parsirajTlak(vrijednost) {
  const podaci = vrijednost?.trim().match(/^(\d{2,3})[\s/\\-](\d{2,3})$/);
  if (!podaci) return null;

  const sistolički = Number(podaci[1]);
  const dijastolički = Number(podaci[2]);
  if (sistolički < 70 || sistolički > 250 || dijastolički < 40 || dijastolički > 150) {
    return null;
  }
  return { sistolički, dijastolički };
}

function parsirajPuls(vrijednost) {
  if (!/^\d{2,3}$/.test(vrijednost?.trim() ?? '')) return null;
  const puls = Number(vrijednost);
  return puls >= 30 && puls <= 220 ? puls : null;
}

function dodajMjerenje(args) {
  const tlak = parsirajTlak(opcija(args, '--tlak') ?? opcija(args, '--blood-pressure'));
  const puls = parsirajPuls(opcija(args, '--puls') ?? opcija(args, '--pulse'));

  if (!tlak) throw new Error('Tlak mora biti u obliku 120/80 (sistolički 70–250, dijastolički 40–150).');
  if (puls === null) throw new Error('Puls mora biti cijeli broj od 30 do 220 otkucaja/min.');

  const mjerenje = {
    tlak: `${tlak.sistolički}/${tlak.dijastolički}`,
    sistolički: tlak.sistolički,
    dijastolički: tlak.dijastolički,
    puls,
    izmjereno: new Date().toISOString()
  };

  const mjerenja = učitajMjerenja();
  mjerenja.push(mjerenje);
  spremiMjerenja(mjerenja);
  console.log(`Mjerenje je spremljeno: ${mjerenje.tlak} mmHg, puls ${puls}/min.`);

  if (tlak.sistolički >= 140 || tlak.dijastolički >= 90) {
    console.log('UPOZORENJE: Tlak je 140/90 ili viši. Javite se liječniku.');
  }
}

function prikažiPovijest() {
  const mjerenja = učitajMjerenja();
  if (mjerenja.length === 0) {
    console.log('Nema spremljenih mjerenja.');
    return;
  }

  console.log('\nPovijest mjerenja:');
  for (const [indeks, mjerenje] of mjerenja.entries()) {
    ispišiMjerenje(mjerenje, indeks + 1);
  }
}

function ispišiMjerenje(mjerenje, redniBroj) {
  const datum = new Date(mjerenje.izmjereno).toLocaleString('hr-HR');
  console.log(`${redniBroj}. ${datum} — tlak ${mjerenje.tlak} mmHg, puls ${mjerenje.puls}/min`);
}

function prikažiZadnjihPet() {
  const zadnjaMjerenja = učitajMjerenja()
    .slice(-5)
    .reverse();

  if (zadnjaMjerenja.length === 0) {
    console.log('Nema spremljenih mjerenja.');
    return;
  }

  console.log('\nZadnjih 5 mjerenja (najnovije prvo):');
  zadnjaMjerenja.forEach((mjerenje, indeks) => ispišiMjerenje(mjerenje, indeks + 1));
}

function pomoć() {
  console.log(`
TlakApp — povijest krvnog tlaka i pulsa

Zapis mjerenja:
  node index.js zapis --tlak 120/80 --puls 72

Ispis povijesti:
  node index.js povijest

Ispis zadnjih 5 mjerenja:
  node index.js zadnjih5

Za interaktivni izbornik pokrenite:
  node index.js
`);
}

async function izbornik() {
  const rl = readline.createInterface({ input, output });
  try {
    while (true) {
      console.log('\n=== TlakApp ===\n1. Zapiši mjerenje\n2. Prikaži povijest\n3. Prikaži zadnjih 5 mjerenja\n0. Izlaz');
      const izbor = (await rl.question('Odaberite opciju: ')).trim();

      if (izbor === '1') {
        const tlak = await rl.question('Tlak (npr. 120/80): ');
        const puls = await rl.question('Puls (otkucaja/min): ');
        try { dodajMjerenje(['--tlak', tlak, '--puls', puls]); }
        catch (greška) { console.log(`Greška: ${greška.message}`); }
      } else if (izbor === '2') prikažiPovijest();
      else if (izbor === '3') prikažiZadnjihPet();
      else if (izbor === '0') break;
      else console.log('Nepoznata opcija.');
    }
  } finally {
    rl.close();
  }
}

const [naredba, ...args] = process.argv.slice(2);

async function main() {
  if (!naredba) await izbornik();
  else if (naredba === 'zapis' || naredba === 'zapiši' || naredba === 'add') dodajMjerenje(args);
  else if (naredba === 'povijest' || naredba === 'list') prikažiPovijest();
  else if (naredba === 'zadnjih5' || naredba === 'zadnja5' || naredba === 'recent') prikažiZadnjihPet();
  else pomoć();
}

main().catch((greška) => {
  console.error(`Greška: ${greška.message}`);
  process.exitCode = 1;
});
