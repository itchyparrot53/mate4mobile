'use strict';

const {models, DEFAULT, resolve} = require('../public/appearance');

// Newest artwork first when the record has no usable year hint.
const generations = {
  '3': [['m3-refresh', 2024], ['m3-black-trim', 2021], ['m3-chrome', 2017]],
  y: [['my-refresh', 2025], ['my-original', 2020]],
  s: [['ms-modern', 0]],
  x: [['mx-modern', 0]]
};

const normalize = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const paints = new Map([
  ['black','PBSB'], ['white','PPSW'], ['pearlwhite','PPSW'], ['whitepearl','PPSW'],
  ['midnightsilver','PMNG'], ['stealthgray','PN01'],
  ['deepblue','PPSB'], ['red','PPMR']
]);
for (const model of models) {
  for (const paint of model.paints) {
    paints.set(normalize(paint.code), paint.code);
    paints.set(normalize(paint.label), paint.code);
  }
}

function appearanceForCar(car) {
  const family = normalize(car?.model).replace(/^model/, '');
  if (!Object.hasOwn(generations, family)) return resolve(DEFAULT);
  const variants = generations[family];
  const paint = paints.get(normalize(car.exterior_color));
  const vin = String(car.vin ?? '').trim().toUpperCase();
  // Tesla uses VIN position ten for model year or build year, depending on plant.
  const yearIndex = /^[A-HJ-NPR-Z0-9]{17}$/.test(vin) ? 'ABCDEFGHJKLMNPRSTVWXY123456789'.indexOf(vin[9]) : -1;
  const yearMatch = yearIndex < 0 ? null : variants.find(([,start]) => start <= 2010 + yearIndex);
  const paintMatch = variants.find(([id]) => models.find(m => m.id === id).paints.some(p => p.code === paint));
  const [model] = yearMatch || paintMatch || variants[0];
  return resolve({model, paint});
}

module.exports = {appearanceForCar};
