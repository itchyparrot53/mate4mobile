'use strict';

document.querySelectorAll('[data-copy]').forEach(button=>{
 const label=button.textContent;
 let reset;
 button.addEventListener('click',async()=>{
  const target=document.getElementById(button.dataset.copy);
  const text=target instanceof HTMLTextAreaElement?target.value:target.textContent;
  const status=document.getElementById(button.dataset.copyStatus||'copy-status');
  try{
   await navigator.clipboard.writeText(text);
   button.textContent='Copied';
   status.textContent=button.dataset.copySuccess||'Command copied';
   clearTimeout(reset);reset=setTimeout(()=>button.textContent=label,2200);
  }catch{
   const details=target.closest('details');if(details)details.open=true;
   if(target instanceof HTMLTextAreaElement){target.focus();target.select();}
   else{const range=document.createRange();range.selectNodeContents(target);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}
   status.textContent=button.dataset.copyFallback||'Copy unavailable. The command is selected; copy it manually.';
  }
 });
});
function bindChoices(attribute, onSelect) {
  const buttons = document.querySelectorAll('[' + attribute + ']');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const peer of buttons) peer.setAttribute('aria-pressed', String(peer === button));
      onSelect(button.getAttribute(attribute));
    });
  }
  buttons[0].parentElement.hidden = false;
}

const previews = {
  overview: ['vehicle', 'demo/', 'Battery, range and today’s driving'],
  activity: ['activity', 'demo/#activity', 'Weekly distance by efficiency and lifetime badges'],
  charges: ['charging', 'demo/#charges', 'Charging history, energy and recorded costs']
};
bindChoices('data-preview', view => {
  const [name, url, description] = previews[view];
  const image = document.getElementById('screen-image');
  image.src = 'previews/' + view + '.webp';
  image.alt = 'Open the ' + name + ' demo. ' + description + '.';
  document.getElementById('screen-link').href = url;
  const caption = document.getElementById('screen-caption');
  caption.href = url;
  caption.textContent = 'Open ' + name + ' demo';
});

// The six samples correspond to successive vertices of the illustrative route.
const routeSamples = [
  {minute: 0, x: 122, y: 340, speed: 0, power: 0, battery: 90},
  {minute: 8, x: 165, y: 236, speed: 31, power: 16, battery: 88},
  {minute: 15, x: 279, y: 262, speed: 48, power: 27, battery: 86},
  {minute: 23, x: 328, y: 144, speed: 42, power: -12, battery: 84},
  {minute: 31, x: 435, y: 174, speed: 29, power: 8, battery: 83},
  {minute: 38, x: 480, y: 91, speed: 0, power: 0, battery: 82}
];
const slider = document.getElementById('route-time');
let metric = 'speed';
function renderJourney() {
  const sample = routeSamples[slider.valueAsNumber];
  const marker = document.querySelector('.route-position');
  marker.setAttribute('cx', sample.x);
  marker.setAttribute('cy', sample.y);
  document.getElementById('route-minute').textContent = sample.minute + ' min';
  slider.setAttribute('aria-valuetext', sample.minute + ' minutes into the drive');
  const unit = document.createElement('small');
  unit.textContent = {speed: 'mph', power: 'kW', battery: '%'}[metric];
  document.getElementById('sample-reading').replaceChildren(String(sample[metric]) + ' ', unit);
  const powerNote = sample.power < 0 ? 'Regeneration is returning energy to the battery.' : 'Power drawn at this point in the drive.';
  document.getElementById('reading-note').textContent = {speed: 'Speed at this point in the drive.', power: powerNote, battery: 'Battery level at this point in the drive.'}[metric];
}
slider.parentElement.hidden = false;
slider.addEventListener('input', renderJourney);
bindChoices('data-reading', choice => { metric = choice; renderJourney(); });

// Two measures for the same nine illustrative sessions, ordered oldest first.
const sessions = [
  [27,2.30], [22.8,1.94], [18.6,1.58], [27,2.30], [22.8,1.94],
  [18.6,1.58], [27,2.30], [22.8,1.94], [18.6,1.58]
];
function renderCharging(measure) {
  const spend = measure === 'cost';
  const values = sessions.map(pair => pair[spend ? 1 : 0]);
  const sum = values.reduce((total, n) => total + n, 0);
  const format = n => spend ? '£' + n.toFixed(2) : String(n);
  document.getElementById('charge-label').textContent = spend ? 'Recorded spend' : 'Energy added';
  const unit = document.createElement('small');
  unit.textContent = spend ? '' : ' kWh';
  document.getElementById('charge-total').replaceChildren(spend ? format(sum) : sum.toFixed(1), unit);
  document.getElementById('charge-range').textContent = format(Math.min(...values)) + '–' +
    format(Math.max(...values)) + (spend ? ' each' : ' kWh each');
  const chart = document.getElementById('charge-bars');
  const scale = spend ? 3 : 30;
  chart.hidden = false;
  chart.replaceChildren(...values.map(value => {
    const bar = document.createElement('i');
    bar.style.setProperty('--h', (100 * value / scale) + '%');
    return bar;
  }));
}
bindChoices('data-charge', renderCharging);
renderCharging('energy');

const menu = document.querySelector('.mobile-menu');
document.addEventListener('click', event => {
  if (menu.open && (!menu.contains(event.target) || event.target.closest('a'))) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
