import assert from 'node:assert/strict';
import {simulate} from './browser-fixture.mjs';
const {byId,tabs,themes,select,storage}=simulate();
assert.equal(tabs.length,5);assert.equal(themes.length,5);
for(const tab of tabs){
 tab.click();
 assert.equal(tab.attributes['aria-current'],'page');
 assert.equal(tabs.filter(t=>t.attributes['aria-current']).length,1);
 for(const p of select('[data-page]'))assert.equal(!p.hidden,p.dataset.page.split(' ').includes(tab.dataset.destination));
}
assert(!byId['browse-panel'].hidden);
for(const theme of themes){
 theme.click();assert.equal(theme.attributes['aria-pressed'],'true');
 assert.equal(storage.get('brp-theme')||'auto',theme.dataset.style);
}
byId.rail.click();assert.equal(byId.rail.attributes['aria-expanded'],'false');
tabs[2].click();
for(const plan of select('.plan-switch-btn')){
 plan.click();assert.equal(storage.get('brp-plan'),plan.dataset.plan);
}
byId['today-card'].click();assert(!byId['reading-view'].hidden);
byId['back-home-btn'].click();assert(byId['reading-view'].hidden);
assert.equal(tabs[2].attributes['aria-current'],'page');
console.log('PASS: script startup, five destinations, five themes, sidebar, plans and Back');
