const STORAGE_KEY = 'finobserver_data_v1';

const defaultState = {
  categories: {income:['Зарплата','Стипендия'], expense:['Еда','Транспорт','Развлечения']},
  operations: [
    {id: id(),type:'income',amount:50000,date:'2025-08-01',category:'Зарплата',desc:'Зарплата за август'},
    {id: id(),type:'expense',amount:350,date:'2025-09-02',category:'Транспорт',desc:'Проезд'},
    {id: id(),type:'expense',amount:1200,date:'2025-09-05',category:'Еда',desc:'Обед'}
  ]
};

function id(){return 'op_'+Math.random().toString(36).slice(2,9)}
function load(){ try{const raw=localStorage.getItem(STORAGE_KEY); return raw?JSON.parse(raw):structuredClone(defaultState)}catch(e){return structuredClone(defaultState)}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}
let state = load();

function navUpdateActive(path){document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active', a.dataset.route===path))}
function router(path){history.pushState({},'',path);render(path);navUpdateActive(path);}
window.addEventListener('popstate',()=>render(location.pathname));
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();router(a.dataset.route);}))

function mount(html){document.getElementById('app').innerHTML = html}
function formatMoney(n){return Number(n).toLocaleString('ru-RU')+' ₽'}
function today(){return new Date().toISOString().slice(0,10)}
function escapeHtml(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}

function render(path){
  const p=path.split('?')[0]||'/';
  if(p==='/') return renderDashboard();
  if(p==='/income') return renderIncome();
  if(p==='/expenses') return renderExpenses();
  if(p==='/stats') return renderStats();
  if(p==='/settings') return renderSettings();
  render404();
}

/* --- Dashboard --- */
function sumByType(t){return state.operations.filter(o=>o.type===t).reduce((s,o)=>s+o.amount,0)}
function renderDashboard(){ /* ... код как в полном примере (быстрая форма, диаграмма, таблица) ... */ }

/* --- Income / Expenses / Stats / Settings --- */
/* Используйте код из полного примера: renderIncome, renderExpenses, renderStats, renderSettings, render404,
   а также drawPie, drawBar, exportJSON, importJSON, exportCSV, resetData. */

/* init */
save(); render(location.pathname);
setTimeout(()=>{drawPie();drawBar();},300);
