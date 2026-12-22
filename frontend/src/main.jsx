import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Activity, ArrowRight, Atom, Check, ChevronDown, Clock3, Command, Copy, Delete, Equal, History, Moon, PanelRightClose, Sun } from 'lucide-react'
import './style.css'

const groups = [
  { title: 'Trigonometry', items: [['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['sin⁻¹', 'asin('], ['cos⁻¹', 'acos('], ['tan⁻¹', 'atan(']] },
  { title: 'Functions', items: [['√', 'sqrt('], ['∛', 'cbrt('], ['x²', '^2'], ['xʸ', '^'], ['ln', 'ln('], ['log', 'log('], ['|x|', 'abs('], ['n!', '!'], ['eˣ', 'exp('], ['⌊x⌋', 'floor('], ['⌈x⌉', 'ceil('], ['round', 'round(']] },
  { title: 'Constants', items: [['π', 'pi'], ['e', 'e'], ['Ans', 'ans']] },
]
const basic = ['7', '8', '9', 'DEL', 'AC', '4', '5', '6', '×', '÷', '1', '2', '3', '+', '−', '0', '.', '%', '(', ')', '±', 'Ans', 'π', '=']
const fmt = n => {
  if (!Number.isFinite(n)) return 'Error'
  if (n === 0) return '0'
  return Number(n.toPrecision(11)).toLocaleString('en-US', { maximumFractionDigits: 10, useGrouping: false })
}

function App() {
  const [expr, setExpr] = useState('')
  const [result, setResult] = useState('0')
  const [mode, setMode] = useState('DEG')
  const [angleOpen, setAngleOpen] = useState(false)
  const [expanded, setExpanded] = useState(true)
  const [history, setHistory] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('orbitHistory') || '[]')
      return Array.isArray(saved) ? saved.filter(item => item && typeof item.expression === 'string' && typeof item.result === 'string') : []
    } catch { return [] }
  })
  const [memory, setMemory] = useState(null)
  const [tab, setTab] = useState('History')
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('orbitTheme') === 'dark' ? 'dark' : 'light' } catch { return 'light' }
  })
  const display = useRef(null)
  const lastAnswer = useRef(0)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('orbitTheme', theme) } catch {}
  }, [theme])
  useEffect(() => { fetch('/api/health').then(r => setOnline(r.ok)).catch(() => setOnline(false)) }, [])

  const calculate = async (value = expr) => {
    if (!value.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/evaluate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expression: value.replace(/\bAns\b/g, String(lastAnswer.current)), angleMode: mode }),
      })
      let data
      try { data = await response.json() } catch { throw new Error('The calculator returned an invalid response') }
      if (!response.ok) throw new Error(data.error || 'Calculation failed')
      if (typeof data.result !== 'number' || !Number.isFinite(data.result)) throw new Error('The calculator returned an invalid result')
      lastAnswer.current = data.result
      const formatted = fmt(data.result)
      setResult(formatted)
      setHistory(items => {
        const next = [{ expression: value, result: formatted, time: Date.now() }, ...items].slice(0, 40)
        try { localStorage.setItem('orbitHistory', JSON.stringify(next)) } catch {}
        return next
      })
    } catch (e) {
      setError(e.message === 'Failed to fetch' ? 'Calculator engine offline. Start the Java server and try again.' : (e.message || 'Calculation failed'))
    } finally { setBusy(false) }
  }

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Enter') { e.preventDefault(); calculate(); return }
      if (e.target === display.current) return
      if (e.key === 'Escape') { setExpr(''); setError(''); return }
      if (e.key === 'Backspace') { setExpr(x => x.slice(0, -1)); setError(''); return }
      if (/^[0-9.+\-*/%^!()]$/.test(e.key)) { setExpr(x => x + e.key); setError('') }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expr, mode, busy])

  const insert = value => {
    setExpr(x => x + (value === 'Ans' ? String(lastAnswer.current) : value))
    setError('')
    display.current?.focus()
  }
  const put = key => {
    if (key === 'AC') { setExpr(''); setResult('0'); setError(''); return }
    if (key === 'DEL') { setExpr(x => x.slice(0, -1)); setError(''); return }
    if (key === '±') { setExpr(x => x ? `-(${x})` : '-'); setError(''); return }
    if (key === '=') { calculate(); return }
    const symbols = { '×': '*', '÷': '/', '−': '-', 'π': 'pi' }
    setExpr(x => x + (symbols[key] || key))
    setError('')
  }
  const clearHistory = () => {
    setHistory([])
    try { localStorage.removeItem('orbitHistory') } catch {}
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch { setError('Clipboard access is unavailable in this browser.') }
  }

  return <div className="page">
    <header className="topbar">
      <a className="brand" href="#calculator" aria-label="Orbit calculator home"><span className="brand-mark"><Atom size={18} /></span><span>orbit<span className="brand-dot">.</span></span></a>
      <div className="top-center">INDEPENDENT SCIENTIFIC CALCULATOR <span className="top-sep">/</span> JAVA 8</div>
      <div className="header-actions">
        <div className={`engine-status ${online ? 'is-online' : 'is-offline'}`} role="status"><span />{online ? 'ENGINE READY' : 'ENGINE OFFLINE'}</div>
        <button className="theme-toggle" type="button" onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
          {theme === 'light' ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
          <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
        </button>
      </div>
    </header>

    <main id="calculator" className={`shell ${!expanded ? 'no-history' : ''}`}>
      <aside className="intro-panel">
        <div className="intro-kicker"><span>FIELD INSTRUMENT</span><span className="intro-number">No. 01</span></div>
        <p className="intro-overline">ORBIT / SCIENCE</p>
        <h1>Make the<br />numbers<br /><em>make sense.</em></h1>
        <p className="intro-copy">A precise scientific calculator for the work in front of you. Type a full expression, choose your angle unit, and keep moving.</p>
        <div className="intro-rule" />
        <dl className="spec-list">
          <div><dt>ANGLE UNITS</dt><dd>Degrees · radians · grads</dd></div>
          <div><dt>CALCULATION</dt><dd>Java 8 expression engine</dd></div>
          <div><dt>LOCAL RECORD</dt><dd>History stays in this browser</dd></div>
        </dl>
        <p className="intro-note">Try <button onClick={() => { setExpr('sin(30) + 2^2 * 2'); setError(''); display.current?.focus() }}>sin(30) + 2² × 2</button></p>
      </aside>

      <section className="calc-panel" aria-label="Scientific calculator">
        <div className="panel-top">
          <div className="eyebrow"><span className="eyebrow-icon"><Activity size={14} /></span><span>CALCULATION DESK</span></div>
          <div className="panel-tools">
            <div className="angle-wrap"><button className="angle-button" aria-expanded={angleOpen} onClick={() => setAngleOpen(v => !v)}>{mode}<ChevronDown size={13} /></button>
              {angleOpen && <div className="angle-menu">{['DEG', 'RAD', 'GRAD'].map(unit => <button onClick={() => { setMode(unit); setAngleOpen(false) }} className={mode === unit ? 'chosen' : ''} key={unit}>{unit}{mode === unit && <Check size={13} />}</button>)}</div>}
            </div>
            <button className="icon-btn sm" aria-label={expanded ? 'Hide history' : 'Show history'} onClick={() => setExpanded(v => !v)}><PanelRightClose size={16} /></button>
          </div>
        </div>
        <div className="display">
          <div className="display-caption"><label htmlFor="expression">EXPRESSION</label><span className="shortcut"><Command size={12} /> ENTER TO CALCULATE</span></div>
          <input id="expression" ref={display} aria-invalid={!!error} aria-describedby={error ? 'calc-error' : undefined} autoComplete="off" spellCheck="false" value={expr} onChange={e => { setExpr(e.target.value); setError('') }} placeholder="Type an expression…" />
          <div className="result-line"><div className="result-label"><span className="result-bullet" /> RESULT</div><div className={`result-value ${error ? 'has-error' : ''}`} title={error || result} aria-live="polite">{busy ? 'Calculating…' : result}</div><button className="copy-btn" aria-label="Copy result" onClick={copy} disabled={busy}>{copied ? <Check size={15} /> : <Copy size={15} />}</button></div>
          {error && <div id="calc-error" className="error-detail" role="alert">{error}</div>}
        </div>
        <div className="scientific"><div className="section-heading"><span>FUNCTIONS</span><span className="line-fill" /></div>
          {groups.map(group => <div className="function-group" key={group.title}><span className="group-label">{group.title}</span><div className="function-grid">{group.items.map(([label, value]) => <button key={label} className="function-key" onClick={() => insert(value)}>{label}</button>)}</div></div>)}
        </div>
        <div className="basic"><div className="section-heading"><span>KEYPAD</span><span className="line-fill" /><span className="keyboard-hint">Keyboard ready</span></div>
          <div className="key-grid">{basic.map((key, index) => <button key={`${key}-${index}`} aria-label={key === 'DEL' ? 'Delete last character' : key === 'AC' ? 'Clear expression' : key} onClick={() => put(key)} className={`key ${['DEL', 'AC'].includes(key) ? 'utility' : ''} ${['×', '÷', '+', '−', '%', '(', ')'].includes(key) ? 'operator' : ''} ${key === '=' ? 'equals' : ''}`}>{key === 'DEL' ? <Delete size={17} /> : key === '=' ? <Equal size={20} /> : key}</button>)}</div>
        </div>
        <footer className="calc-footer"><div className={online ? '' : 'engine-offline'}><span className="engine-dot" />{online ? 'JAVA ENGINE CONNECTED' : 'WAITING FOR JAVA ENGINE'}</div><span>Precision without the noise.</span></footer>
      </section>

      {expanded && <aside className="history-panel" aria-label={tab}>
        <div className="history-head"><div className="history-tabs"><button onClick={() => setTab('History')} className={tab === 'History' ? 'active-tab' : ''}><History size={15} />History</button><button onClick={() => setTab('Memory')} className={tab === 'Memory' ? 'active-tab' : ''}><Atom size={15} />Memory</button></div></div>
        {tab === 'History' ? <><div className="history-subhead"><span>RECENT CALCULATIONS</span><button onClick={clearHistory} disabled={!history.length}>CLEAR</button></div>
          {history.length ? <div className="history-list">{history.map((item, i) => <button className="history-item" key={`${item.time}-${i}`} onClick={() => { setExpr(item.expression); setResult(item.result); setError('') }}><span className="history-expr">{item.expression}</span><span className="history-bottom"><span className="history-result">= {item.result}</span><span className="history-time">{new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></span></button>)}</div>
            : <div className="empty-history"><span className="empty-index">01</span><span className="empty-title">No calculations yet</span><span className="empty-copy">Your recent work will be recorded here, on this device.</span></div>}
        </> : <div className="memory-view"><div className="history-subhead"><span>WORKING MEMORY</span></div>{memory === null ? <div className="empty-history"><span className="empty-index">M</span><span className="empty-title">Memory is clear</span><span className="empty-copy">Store the current answer to recall it later.</span><button className="memory-action" onClick={() => setMemory(result)} disabled={!!error || busy}>Store current result</button></div> : <div className="memory-saved"><span className="memory-label">STORED VALUE</span><strong>{memory}</strong><div className="memory-actions"><button className="memory-action" onClick={() => insert(String(memory))}>Recall value</button><button className="memory-action secondary" onClick={() => setMemory(null)}>Clear</button></div></div>}</div>}
        <div className="history-bottom-card"><span className="tip-mark">↵</span><p>Press <kbd>Enter</kbd> to calculate. Use <kbd>Esc</kbd> to clear.</p></div>
      </aside>}
    </main>
    <div className="below"><span><span className="below-dot" />Designed for careful work</span><button onClick={() => setExpanded(v => !v)}>{expanded ? 'Hide history' : 'Show history'}<ArrowRight size={13} /></button></div>
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
