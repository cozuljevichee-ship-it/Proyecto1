import { useState } from 'react'

export function ConvenioCard({ name, desc }: { name: string; desc: string }) {
  const [hov, setHov] = useState(false)
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        padding: '36px 28px',
        background: hov ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.09)',
        textAlign: 'center',
        transition: 'background 0.3s',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '18px' }}>
        <div style={{ position: 'relative', width: '14px', height: '18px', opacity: hov ? 0.4 : 0.2, transition: 'opacity 0.3s' }}>
          <span style={{ position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)', width: '1px', height: '100%', background: '#fff', display: 'block' }} />
          <span style={{ position: 'absolute', top: '35%', left: 0, width: '100%', height: '1px', background: '#fff', display: 'block' }} />
        </div>
      </div>
      <p style={{ fontFamily: "'Playfair Display', serif", fontSize: '17px', fontWeight: 500, color: '#fff', marginTop: 0, marginBottom: '8px', marginLeft: 0, marginRight: 0 }}>{name}</p>
      <p style={{ fontFamily: "'Crimson Text', serif", fontSize: '13px', color: 'rgba(255,255,255,0.32)', lineHeight: 1.65, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 }}>{desc}</p>
    </div>
  )
}
