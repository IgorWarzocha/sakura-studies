export const pickerCss = `
:root { color-scheme: dark; font-family: Arial, Helvetica, sans-serif; }
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; }
button, a { -webkit-tap-highlight-color: transparent; }
.picker { min-height: 100svh; display: flex; flex-direction: column; background: #211f1d; color: #f3eee7; }
.masthead { display: grid; grid-template-columns: minmax(250px, 1fr) auto minmax(150px, 1fr); align-items: center; gap: 28px; padding: 20px clamp(20px, 3vw, 52px); border-bottom: 1px solid #49433e; }
.identity { min-width: 0; }
h1 { margin: 0; font-size: clamp(19px, 2vw, 29px); font-weight: 500; letter-spacing: -.045em; line-height: 1.12; }
.navigation { min-width: 0; display: grid; gap: 8px; }
.kinds { display: flex; gap: 18px; }
.kinds button { padding: 4px 0 6px; border: 0; border-bottom: 2px solid transparent; background: transparent; color: #beb5ae; font: inherit; font-size: 13px; cursor: pointer; }
.kinds button:hover { color: #fff; }
.kinds button[aria-pressed='true'] { color: #fff; border-color: #e6aaa0; }
.choices { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
.choice { min-width: 134px; padding: 9px 14px 10px; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; border: 1px solid transparent; background: transparent; color: #beb5ae; cursor: pointer; text-align: left; transition: background .15s, color .15s, border-color .15s; }
.choice:hover { color: #fff; background: #38332f; }
.choice[aria-pressed='true'] { color: #fff; background: #413431; border-color: #97706c; }
.choice-name { font-size: 16px; font-weight: 600; letter-spacing: -.02em; }
.choice-cost { color: #cfb0a9; font-size: 12px; font-variant-numeric: tabular-nums; }
.open-link { justify-self: end; color: #eee5dd; font-size: 12px; letter-spacing: .01em; text-decoration: none; border-bottom: 1px solid #9e817c; padding: 8px 0; white-space: nowrap; }
.open-link:hover { color: #fff; border-color: #fff; }
.open-link span { margin-left: 6px; }
:is(.choice, .kinds button, .open-link):focus-visible { outline: 2px solid #e6aaa0; outline-offset: 3px; }
.preview { flex: 1; min-height: min(650px, 70svh); position: relative; background: #f1e9df; }
.preview iframe { width: 100%; height: 100%; display: block; position: absolute; inset: 0; border: 0; }
@media (max-width: 1280px) {
  .masthead { grid-template-columns: 1fr auto; gap: 15px; padding-block: 15px; }
  .identity { grid-column: 1 / -1; }
  .choices { grid-row: 2; }
  .open-link { grid-row: 2; }
  .preview { min-height: 65svh; }
}
@media (max-width: 900px) {
  .masthead { grid-template-columns: 1fr; }
  .navigation, .choices { width: 100%; }
  .choice { min-width: 0; min-height: 44px; justify-content: center; align-items: center; padding-inline: 10px; }
  .choice-name { font-size: 14px; }
  .open-link { grid-row: 3; justify-self: start; }
}
@media (max-width: 540px) { .choices { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 359px) { .choices { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .choice { transition: none; } }
`;
