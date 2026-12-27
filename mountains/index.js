// Every mountain there is, in the order the front page shows them. After a change here, or to what a mountain says about itself: node tools/pages.mjs
import everest from './everest/mountain.js';
import k2 from './k2/mountain.js';
import brevent from './brevent/mountain.js';
import wyddfa from './wyddfa/mountain.js';
import vinson from './vinson/mountain.js';

export const SITE = 'https://t-d-d.github.io/everest-on-skis/'; // where the website is: a link sent to somebody needs the whole address of its picture

export default [everest, k2, brevent, wyddfa, vinson];
