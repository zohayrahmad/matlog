/* Mat Log 3.0 entry point. */
import { html, render, useEffect } from './ui/h.js';
import { useApp, useRoute, applyTheme, boot, toast } from './ui/app-state.js';
import { TopBar, Tabs, SheetHost, Toast } from './ui/kit.js';
import { Today } from './ui/today.js';
import { Log } from './ui/log.js';
import { Game } from './ui/game.js';
import { Journey, Camp, Report } from './ui/journey.js';
import { openDebrief } from './ui/debrief.js';
import { openSettings } from './ui/settings.js';

function App() {
  useApp();
  const route = useRoute();
  useEffect(() => {
    applyTheme();
    if (boot.error) toast(boot.error);
    const mq = matchMedia('(prefers-color-scheme: light)');
    const onTheme = () => applyTheme();
    mq.addEventListener?.('change', onTheme);
    return () => mq.removeEventListener?.('change', onTheme);
  }, []);
  const screens = { today: Today, log: Log, game: Game, journey: Journey, camp: Camp, report: Report };
  const Screen = screens[route[0]] || Today;
  return html`<div class="app">
      <${TopBar} onSettings=${() => openSettings()}/>
      <main key=${route.join('/')}><${Screen} route=${route}/></main>
    </div>
    <${Tabs} route=${route} onDebrief=${() => openDebrief()}/>
    <${SheetHost}/>
    <${Toast}/>`;
}

applyTheme();
render(html`<${App}/>`, document.getElementById('root'));

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
