import { createContext, useCallback, useContext, useState, useRef, useEffect, type ComponentProps, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import logoImg from '@/imports/ChatGPT_Image_2_ago_2026__06_27_33.png'
import navLogoImg from '@/imports/logo-nav-jesus-nazareno.png'
import serviciosRosa from '@/imports/servicios-rosa.png'
import serviceCeremonyPhoto from '@/imports/servicio-ceremonias.webp'
import serviceWakePhoto from '@/imports/servicio-velatorio.webp'
import serviceHearsePhoto from '@/imports/servicio-transporte.webp'
import servicePaperworkPhoto from '@/imports/servicio-tramites.webp'
import serviceTransferPhoto from '@/imports/servicio-traslados.webp'
import catalogCasketPhoto from '@/imports/catalogo-ataudes.webp'
import catalogUrnPhoto from '@/imports/catalogo-urnas.webp'
import catalogFleetPhoto from '@/imports/catalogo-carrozas.webp'
import { LanguageContext, translate, useTranslation, type Language } from './i18n'

const NAV_LINKS = [
  { label: 'Inicio', id: 'inicio' },
  { label: 'Servicios', id: 'servicios' },
  { label: 'Velatorio', id: 'velatorio' },
  { label: 'Convenios', id: 'convenios' },
  { label: 'Contáctenos', id: 'contacto' },
  { label: 'Equipo', id: 'equipo' },
  { label: 'Acerca de Nosotros', id: 'acerca' },
] as const

const PAGE_SECTIONS = [...NAV_LINKS, { id: 'acerca-final', label: 'Acerca de Nosotros · copia final' }] as const
type PageSectionId = (typeof PAGE_SECTIONS)[number]['id']
type AboutId = 'acerca' | 'acerca-final'
const CurrentSection = createContext<PageSectionId | null>(null)

const TYPE_FONTS = {
  'Playfair Display': "'Playfair Display', Georgia, serif",
  'Crimson Text': "'Crimson Text', Georgia, serif",
  Georgia: 'Georgia, serif',
  Arial: 'Arial, sans-serif',
  'Sistema': 'system-ui, sans-serif',
} as const

type TextDesign = {
  hidden?: boolean
  font?: keyof typeof TYPE_FONTS
  size?: number
  color?: string
  align?: 'left' | 'center' | 'right'
  horizontal?: number
  spacing?: number
  x?: number
  y?: number
  weight?: number
  italic?: 'normal' | 'italic'
}

const TextDesignContext = createContext({
  designFor: (_id: string): React.CSSProperties => ({}),
  selectText: (_id: string) => {},
  moving: false,
  selected: '',
  isHidden: (_id: string): boolean => false,
  isRemoved: (_id: string): boolean => false,
  removeOriginal: (_id: string, _label: string) => {},
  duplicateText: (_section: PageSectionId, _id: string, _value: string) => {},
})

const originalActionClass = 'min-h-11 rounded border border-white/35 bg-[#231914] px-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d9a679]'

type OrnamentStyle = { x: number; y: number; size: number; angle: number; color: string; opacity: number }
type OrnamentEntry = { id: string; label: string; color: string; opacity: number }
const OrnamentContext = createContext({
  editable: false,
  select: (_entry: OrnamentEntry, _keyboard: boolean) => {},
  move: (_id: string, _x: number, _y: number) => {},
  designs: {} as Record<string, Partial<OrnamentStyle>>,
  highlighted: '',
})
const ornamentValues = ({ color, opacity }: OrnamentEntry, design?: Partial<OrnamentStyle>): OrnamentStyle =>
  ({ x: 0, y: 0, size: 100, angle: 0, color, opacity, ...design })

function useOrnament(id: string, label: string, color: string, opacity: number) {
  const { editable, select, move, designs, highlighted } = useContext(OrnamentContext)
  const { isRemoved } = useContext(TextDesignContext)
  const entry = { id, label, color, opacity }
  const design = ornamentValues(entry, designs[id])
  const drag = useRef<{ pointer: number; x: number; y: number; startX: number; startY: number } | null>(null)
  return {
    editable,
    hidden: isRemoved(`ornament-${id}`),
    highlighted: highlighted === id,
    css: {
      color: design.color, opacity: editable && highlighted === id ? Math.max(0.3, design.opacity / 100) : design.opacity / 100,
      translate: `${design.x}px ${design.y}px`, rotate: `${design.angle}deg`, scale: `${design.size / 100}`,
    } satisfies React.CSSProperties,
    interactions: editable ? {
      role: 'button' as const, tabIndex: 0, 'aria-label': `Editar ${label}`, 'aria-pressed': highlighted === id,
      'data-nopen': true,
      onPointerDown: (event: ReactPointerEvent<HTMLElement | SVGElement>) => {
        if (!event.isPrimary || event.button !== 0) return
        event.stopPropagation()
        select(entry, false)
        drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, startX: design.x, startY: design.y }
        event.currentTarget.setPointerCapture(event.pointerId)
      },
      onPointerMove: (event: ReactPointerEvent<HTMLElement | SVGElement>) => {
        const active = drag.current
        if (!active || active.pointer !== event.pointerId) return
        const dx = event.clientX - active.x
        const dy = event.clientY - active.y
        if (Math.hypot(dx, dy) < 3 && design.x === active.startX && design.y === active.startY) return
        move(id, limit(Math.round(active.startX + dx), -240, 240), limit(Math.round(active.startY + dy), -160, 160))
      },
      onLostPointerCapture: () => { drag.current = null },
      onClick: (event: React.MouseEvent) => { event.stopPropagation(); select(entry, false) },
      onKeyDown: (event: React.KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          event.stopPropagation()
          select(entry, true)
          return
        }
        const offsets: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
        const offset = offsets[event.key]
        if (!offset) return
        event.preventDefault()
        event.stopPropagation()
        const step = event.shiftKey ? 10 : 2
        select(entry, false)
        move(id, limit(design.x + offset[0] * step, -240, 240), limit(design.y + offset[1] * step, -160, 160))
      },
    } : {},
  }
}

function Ornament({ id, label, color = '#ffffff', opacity = 35, style, shape = 'line', vertical = false, className = '', children, as: Tag = 'div' }: {
  id: string; label: string; color?: string; opacity?: number; style?: React.CSSProperties;
  shape?: 'line' | 'cross' | 'frame' | 'custom'; vertical?: boolean; className?: string; children?: ReactNode; as?: 'div' | 'span'
}) {
  const ornament = useOrnament(id, label, color, opacity)
  if (ornament.hidden) return null
  return <Tag id={`ornament-${id}`} {...ornament.interactions} aria-hidden={ornament.editable ? undefined : true}
    className={`${ornament.editable && shape !== 'frame' ? 'pointer-events-auto touch-none cursor-grab active:cursor-grabbing' : 'pointer-events-none'} ${ornament.highlighted ? 'outline-2 outline-offset-4 outline-cyan-300' : ''} ${ornament.editable ? 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 after:pointer-events-auto after:absolute after:z-10 after:min-h-11 after:min-w-11 after:touch-none after:cursor-grab after:rounded-sm after:content-[""] hover:after:ring hover:after:ring-cyan-300 active:after:cursor-grabbing' : ''} ${ornament.editable && !className.split(' ').includes('absolute') && !className.split(' ').includes('relative') ? 'relative' : ''} ${shape === 'frame' ? 'after:-top-1 after:-left-1' : 'after:top-1/2 after:left-1/2 after:-translate-1/2'} ${vertical ? 'after:h-full' : ''} ${className}`}
    style={{ ...style, ...ornament.css, background: shape === 'line' ? 'currentColor' : style?.background, border: shape === 'frame' ? '1px solid currentColor' : style?.border }}>
    {shape === 'cross' && <>
      <span className="absolute top-0 left-1/2 h-full w-px -translate-x-1/2 bg-current" />
      <span className="absolute top-[35%] left-0 h-px w-full bg-current" />
    </>}
    {children}
  </Tag>
}

function OrnamentPanel({ entry, design, nearBottom, nearRight, onChange, onReset, onRemove, onClose }: {
  entry: OrnamentEntry; design?: Partial<OrnamentStyle>; nearBottom: boolean; nearRight: boolean;
  onChange: (patch: Partial<OrnamentStyle>) => void; onReset: () => void; onRemove: () => void; onClose: () => void
}) {
  const value = ornamentValues(entry, design)
  const controls = [
    ['x', 'Mover horizontalmente', -240, 240, ' px'],
    ['y', 'Mover verticalmente', -160, 160, ' px'],
    ['size', 'Tamaño', 25, 300, '%'],
    ['angle', 'Giro', -180, 180, '°'],
    ['opacity', 'Opacidad', 0, 100, '%'],
  ] as const
  return <div id="ornament-panel" role="region" aria-labelledby="ornament-panel-title" tabIndex={-1}
    className={`fixed right-3 left-3 z-[240] grid max-h-[45dvh] gap-2 overflow-y-auto rounded border border-white/25 bg-[#15100d] p-3 text-sm text-[#f5f0e8] shadow-xl sm:bottom-3 sm:w-[min(28rem,calc(100vw-1.5rem))] ${nearBottom ? 'top-3 sm:top-auto' : 'bottom-3'} ${nearRight ? 'sm:right-auto' : 'sm:left-auto'}`}
    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
    <div className="flex items-center justify-between gap-3">
      <h2 id="ornament-panel-title" className="min-w-0 break-words font-semibold">{entry.label}</h2>
      <button type="button" className={originalActionClass} onClick={onClose}>Cerrar</button>
    </div>
    <p>Arrastra el adorno para moverlo o ajusta su posición con las flechas del teclado.</p>
    <button type="button" className={`justify-self-start ${originalActionClass}`} onClick={onRemove}>Quitar adorno</button>
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center rounded px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">Ajustar posición y aspecto</summary>
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {controls.map(([key, label, min, max, unit]) => <ImageRange key={key} label={label} min={min} max={max} value={value[key]} unit={unit} onChange={next => onChange({ [key]: next })} />)}
        <label className="grid content-start gap-1">Color
          <input className={`w-full ${blockControl}`} type="color" value={value.color} onChange={event => onChange({ color: event.currentTarget.value })} />
        </label>
      </div>
      <button type="button" className={`mt-2 ${originalActionClass}`} onClick={onReset}>Restablecer aspecto y posición</button>
    </details>
  </div>
}

function RemoveOriginal({ id, label, children = 'Eliminar bloque' }: { id: string; label: string; children?: ReactNode }) {
  const { removeOriginal, moving } = useContext(TextDesignContext)
  if (moving) return null
  return <button type="button" data-nopen className={originalActionClass}
    aria-label={`Eliminar ${label}`} onClick={e => { e.stopPropagation(); removeOriginal(id, label) }}>{children}</button>
}

function TextMoveHandle({ id }: { id: string }) {
  const { moving, selected } = useContext(TextDesignContext)
  if (!moving) return null
  return (
    <span aria-hidden="true" data-text-handle data-selected={selected === id || undefined}
      className="absolute -top-4 right-0 z-10 grid size-11 touch-none cursor-grab select-none place-items-center">
      <span className="grid size-8 place-items-center rounded border border-white/60 bg-[#201914] text-white shadow-md">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3" />
        </svg>
      </span>
    </span>
  )
}

const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function getTextTravel(target: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(target)
  const handle = target.querySelector(':scope > [data-text-handle]')
  if (handle) range.setEndBefore(handle)
  const ink = range.getBoundingClientRect()
  const text = ink.width && ink.height ? ink : target.getBoundingClientRect()
  const scope = target.closest('[data-text-boundary], section, footer, nav') ?? target
  const area = scope.getBoundingClientRect()
  return {
    scope,
    centerOffset: (area.left + area.right - text.left - text.right) / 2,
    left: Math.min(0, Math.max(0, area.left) + 6 - text.left),
    right: Math.max(0, Math.min(document.documentElement.clientWidth, area.right) - 6 - text.right),
    top: Math.min(0, area.top + 6 - text.top),
    bottom: Math.max(0, area.bottom - 6 - text.bottom),
  }
}

const textMoveLimit = 2000
const centerSnapDistance = 10

type CenterGuide = { x: number; top: number; bottom: number }

type TextDrag = {
  id: string; pointerId: number; startX: number; startY: number; scrollY: number
  x: number; y: number; scaleX: number; scaleY: number
  moved: boolean
  travel: ReturnType<typeof getTextTravel>
}

function textDesignCss(design?: TextDesign, menu = false): React.CSSProperties {
  if (!design) return {}
  const size = design.size === undefined ? undefined : Math.min(menu ? 20 : 96, Math.max(14, design.size))
  const horizontal = Math.min(36, Math.max(-36, design.horizontal ?? 0))
  return {
    ...(design.font && { fontFamily: TYPE_FONTS[design.font] }),
    ...(size && { fontSize: menu ? size : `min(${size}px, max(16px, 10vw))` }),
    ...(design.color && { color: design.color }),
    ...(design.align && { textAlign: design.align }),
    ...(horizontal > 0 && { paddingLeft: `${horizontal}px` }),
    ...(horizontal < 0 && { paddingRight: `${-horizontal}px` }),
    ...(design.spacing !== undefined && { marginBlockStart: `${Math.min(64, Math.max(0, design.spacing))}px` }),
    ...((design.x || design.y) && {
      translate: `calc(min(1px, 0.1vw) * ${limit(design.x ?? 0, -textMoveLimit, textMoveLimit)}) calc(min(1px, 0.138889dvh) * ${limit(design.y ?? 0, -textMoveLimit, textMoveLimit)})`,
    }),
    ...(design.weight && { fontWeight: design.weight }),
    ...(design.italic && { fontStyle: design.italic }),
  }
}

const SITE_COPY: Record<string, string> = {
  ...Object.fromEntries(NAV_LINKS.map(({ id, label }) => [`nav-${id}`, label])),
  'catalog-label': 'Nuestros productos · Catálogo',
  'catalog-title': 'Elementos de homenaje, elegidos',
  'catalog-emphasis': 'con serenidad y respeto',
  'catalog-intro': 'Cada pieza, material y vehículo de nuestra colección ha sido seleccionado para honrar la memoria con sobriedad y dignidad.',
  'catalog-action': 'Ver catálogo',
  'convenios-emphasis': 'alivian el camino y facilitan cada trámite',
  'convenios-help-kicker': 'Orientación previsional 24/7',
  'convenios-help-title': '¿No sabe si cuenta con cobertura?',
  'convenios-help-body': 'Le ayudamos a revisar convenios, seguros o cuotas mortuorias según su situación.',
  'convenios-help-action': 'Consultar cobertura',
  'convenios-note': 'La cobertura y la documentación se confirman con cada institución según el caso.',
  'services-kicker': 'Servicios funerarios · Funeraria Jesús Nazareno',
  'services-emphasis': 'guarda su propia luz y su propia historia',
  'services-intro': 'Enfrentar la pérdida de un ser querido es una experiencia profundamente personal. Por eso cuidamos cada etapa, para aliviar la carga en estos momentos difíciles.',
  'services-photo-caption': 'Coordinamos todo con un solo mensaje, a cualquier hora.',
  'ceremonies-title': 'Ceremonias personalizadas',
  'ceremonies-body': 'Te acompañamos a preparar una despedida que respete los deseos y las tradiciones de tu familia.',
  'service-velatorio-title': 'Velatorio',
  'service-velatorio-body': 'Un espacio tranquilo para acompañarse y despedir a un ser querido en familia.',
  'paperwork-title': 'Gestiones administrativas',
  'paperwork-body': 'Te orientamos con la documentación y los trámites necesarios para que puedas dedicar tu tiempo a estar con tu familia.',
  'velatorio-title': 'Nuestro Velatorio',
  'contact-address-label': 'Entorno y acceso',
  'contact-phone-label': 'Asistencia telefónica 24/7',
  'contact-hours': 'Atención 24 horas',
  'contact-intro': 'Estamos a su disposición las 24 horas, todos los días, para acompañarle y atender sus consultas.',
  'contact-phone-note': 'Atención directa y coordinación de servicios y traslados.',
  'contact-whatsapp-note': 'Consultas rápidas y coordinación de documentación y servicios.',
  'contact-coverage-note': 'Atendemos en Punta Arenas y en la Región de Magallanes.',
  'gallery-empty': 'Sin imágenes aún',
  'gallery-help': 'Accede al modo edición para agregar imágenes.',
}

type TextOption = { id: string; label: string }
const textOptions = (entries: [string, string][]): TextOption[] => entries.map(([id, label]) => ({ id, label }))

function TextStylePanel({ options, selected, setSelected, design, onDesign, onReset, onMove, copy, onCopy, canHide }: {
  options: { label: string; items: TextOption[] }[]; selected: string; setSelected: (id: string) => void
  design: TextDesign; onDesign: (patch: TextDesign) => void; onReset: () => void; onMove: () => void
  copy?: string; onCopy: (value: string) => void
  canHide: boolean
}) {
  const field = 'min-h-11 w-full min-w-0 rounded border border-white/35 bg-[#201914] px-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-white'
  return (
    <div id="text-style-panel" className="grid max-h-[42dvh] w-full gap-3 overflow-y-auto rounded border border-white/25 bg-[#15100d] p-3 text-sm text-white">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 font-semibold">Texto a personalizar
          <select className={field} value={selected} onChange={e => setSelected(e.target.value)}>
            {options.map(group => <optgroup key={group.label} label={group.label}>
              {group.items.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </optgroup>)}
          </select>
        </label>
        {copy !== undefined && <label className="grid gap-1 font-semibold">Contenido
          <input className={field} value={copy} onChange={e => onCopy(e.target.value)} />
        </label>}
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
        <label className="grid gap-1">Tipografía
          <select className={field} value={design.font ?? ''} onChange={e => onDesign({ font: (e.target.value || undefined) as TextDesign['font'] })}>
            <option value="">Original</option>
            {Object.keys(TYPE_FONTS).map(font => <option key={font}>{font}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Tamaño (px)
          <input className={field} type="number" min={14} max={selected.startsWith('nav-') ? 20 : 96} placeholder="Original" value={design.size ?? ''}
            onChange={e => onDesign({ size: Number.isFinite(e.currentTarget.valueAsNumber) ? e.currentTarget.valueAsNumber : undefined })}
            onBlur={() => { if (design.size !== undefined) onDesign({ size: Math.min(selected.startsWith('nav-') ? 20 : 96, Math.max(14, design.size)) }) }} />
        </label>
        <label className="grid gap-1">Color
          <input className={`${field} cursor-pointer p-1`} type="color" value={design.color ?? '#ffffff'} onChange={e => onDesign({ color: e.target.value })} />
        </label>
        <label className="grid gap-1">Alineación
          <select className={field} value={design.align ?? ''} onChange={e => onDesign({ align: (e.target.value || undefined) as TextDesign['align'] })}>
            <option value="">Original</option><option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option>
          </select>
        </label>
        <label className="grid gap-1">Sangría (px)
          <input className={field} type="number" min={-36} max={36} placeholder="0" value={design.horizontal ?? ''}
            onChange={e => onDesign({ horizontal: Number.isFinite(e.currentTarget.valueAsNumber) ? e.currentTarget.valueAsNumber : undefined })}
            onBlur={() => { if (design.horizontal !== undefined) onDesign({ horizontal: Math.min(36, Math.max(-36, design.horizontal)) }) }} />
        </label>
        <label className="grid gap-1">Espacio arriba (px)
          <input className={field} type="number" min={0} max={64} placeholder="Original" value={design.spacing ?? ''}
            onChange={e => onDesign({ spacing: Number.isFinite(e.currentTarget.valueAsNumber) ? e.currentTarget.valueAsNumber : undefined })}
            onBlur={() => { if (design.spacing !== undefined) onDesign({ spacing: Math.min(64, Math.max(0, design.spacing)) }) }} />
        </label>
        <label className="grid gap-1">Grosor
          <select className={field} value={design.weight ?? ''} onChange={e => onDesign({ weight: Number(e.target.value) || undefined })}>
            <option value="">Original</option><option value="400">Normal</option><option value="600">Seminegrita</option><option value="700">Negrita</option>
          </select>
        </label>
        <label className="grid gap-1">Estilo
          <select className={field} value={design.italic ?? ''} onChange={e => onDesign({ italic: (e.target.value || undefined) as TextDesign['italic'] })}>
            <option value="">Original</option><option value="normal">Recta</option><option value="italic">Cursiva</option>
          </select>
        </label>
      </div>
      <fieldset className="flex flex-wrap gap-x-3 border-t border-white/25 pt-2">
        <legend className="pr-2 font-semibold">Posición en la página</legend>
        <button type="button" onClick={onMove}
          className="min-h-11 rounded border border-white/45 px-3 focus-visible:outline-2 focus-visible:outline-white">Mover con la cruz</button>
        <button type="button" onClick={() => onDesign({ x: undefined, y: undefined })}
          className="min-h-11 rounded px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">Restablecer posición</button>
      </fieldset>
      <div className="flex flex-wrap gap-x-3">
        {canHide && <button type="button" aria-pressed={Boolean(design.hidden)} onClick={() => onDesign({ hidden: !design.hidden })}
          className="min-h-11 rounded border border-white/45 px-3 focus-visible:outline-2 focus-visible:outline-white">
          {design.hidden ? 'Volver a mostrar texto' : 'Ocultar texto de la página'}
        </button>}
        <button type="button" onClick={onReset} className="min-h-11 rounded px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">Restablecer estilo y posición</button>
      </div>
    </div>
  )
}

function renderPageSections(sections: Record<PageSectionId, ReactElement>, extras: (id: PageSectionId, label: string) => ReactNode) {
  return PAGE_SECTIONS.map(({ id, label }) => <CurrentSection.Provider key={id} value={id}>{sections[id]}{extras(id, label)}</CurrentSection.Provider>)
}

type ImageFit = { x: number; y: number; zoom: number }
const DEFAULT_IMAGE_FIT: ImageFit = { x: 0, y: 0, zoom: 100 }
const ImageFitContext = createContext({
  fits: {} as Record<string, ImageFit>,
  setFit: (_id: string, _fit: ImageFit) => {},
})

function useImageFit(id: string) {
  const { fits, setFit } = useContext(ImageFitContext)
  const fit = fits[id] ?? DEFAULT_IMAGE_FIT
  return { fit, onFit: (next: ImageFit) => setFit(id, next) }
}

function imageTransform({ x, y, zoom }: ImageFit, cropY?: number): React.CSSProperties {
  if (cropY !== undefined && zoom >= 100) {
    // Pan the underlying crop first, then use any extra space created by zooming in.
    const room = (zoom / 100 - 1) / 2
    return { objectPosition: `${50 - x}% ${limit(cropY - y, 0, 100)}%`, transform: `translate(${x * 2 * room}%, ${y * 2 * room}%) scale(${zoom / 100})` }
  }
  return { objectFit: cropY !== undefined ? 'contain' : undefined, transform: x || y || zoom !== 100 ? `translate(${x}%, ${y}%) scale(${zoom / 100})` : undefined }
}

function useImagePan(enabled: boolean, { fit, onFit }: ReturnType<typeof useImageFit>) {
  const start = useRef<{ pointer: number; x: number; y: number; fit: ImageFit; width: number; height: number } | null>(null)
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!enabled || e.button !== 0 || !e.isPrimary) return
      const bounds = e.currentTarget.querySelector('img')?.getBoundingClientRect()
      if (!bounds?.width || !bounds.height) return
      start.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, fit, width: bounds.width * 100 / fit.zoom, height: bounds.height * 100 / fit.zoom }
      e.currentTarget.setPointerCapture(e.pointerId)
      e.preventDefault()
    },
    onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = start.current
      if (!enabled || drag?.pointer !== e.pointerId) return
      onFit({ ...drag.fit,
        x: limit(Math.round(drag.fit.x + (e.clientX - drag.x) * 100 / drag.width), -50, 50),
        y: limit(Math.round(drag.fit.y + (e.clientY - drag.y) * 100 / drag.height), -50, 50),
      })
    },
    onLostPointerCapture: () => { start.current = null },
  }
}

function ImageRange({ label, min, max, value, onChange, unit = '%', step = 1 }: {
  label: string; min: number; max: number; value: number; onChange: (value: number) => void; unit?: string; step?: number
}) {
  return (
    <label className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 text-sm">
      <span>{label}</span><span aria-hidden="true" className="tabular-nums">{value}{unit}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={`${value}${unit}`}
        onChange={e => onChange(e.currentTarget.valueAsNumber)}
        className="col-span-2 h-11 w-full min-w-0 cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" />
    </label>
  )
}

function ImageFitControls({ fit, onFit, label = 'Ajustar imagen', floating = false }: {
  fit: ImageFit; onFit: (fit: ImageFit) => void; label?: string; floating?: boolean
}) {
  return (
    <details data-nopen className="relative min-w-0 text-left text-white">
      <summary className="min-h-11 cursor-pointer rounded border border-white/40 bg-[#15100d] px-3 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{label}</summary>
      <div className={`grid gap-1 rounded border border-white/30 bg-[#15100d] p-3 text-white ${floating ? 'absolute bottom-full left-1/2 z-10 mb-2 w-[min(17rem,calc(100vw-2rem))] -translate-x-1/2 shadow-xl' : 'mt-1'}`}>
        <ImageRange label="Tamaño" min={25} max={300} value={fit.zoom} onChange={zoom => onFit({ ...fit, zoom })} />
        <ImageRange label="Posición horizontal" min={-50} max={50} value={fit.x} onChange={x => onFit({ ...fit, x })} />
        <ImageRange label="Posición vertical" min={-50} max={50} value={fit.y} onChange={y => onFit({ ...fit, y })} />
        <button type="button" className={originalActionClass} onClick={() => onFit(DEFAULT_IMAGE_FIT)}>Restablecer encuadre</button>
      </div>
    </details>
  )
}

function SiteImage({ src, alt, ...props }: ComponentProps<'img'>) {
  const t = useTranslation()
  const [failedSrc, setFailedSrc] = useState<string>()
  const localizedAlt = t(alt ?? '')
  if (!src || failedSrc === src) return <span role="img" aria-label={localizedAlt ? `${localizedAlt}: ${t('Imagen no disponible')}` : t('Imagen no disponible')}
    className={`grid place-items-center bg-[#211914] p-2 text-center text-sm text-white ${props.className ?? ''}`}>{t('Imagen no disponible')}</span>
  return <img {...props} src={src} alt={localizedAlt} onError={() => setFailedSrc(src)} />
}

function SectionBackdrop({ src, shade = 'rgba(8,6,4,0.78)', filter, backgroundId }: {
  src: string; shade?: string; filter?: string; backgroundId?: string
}) {
  const section = useContext(CurrentSection)
  const { fit } = useImageFit(`background-${backgroundId ?? section}`)
  if (!src.trim()) return null
  const edgeFade = 'linear-gradient(to bottom, transparent, black min(22%, 11rem), black max(78%, calc(100% - 11rem)), transparent)'
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-clip"
      style={{ maskImage: edgeFade, WebkitMaskImage: edgeFade }}>
      <SiteImage src={src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ filter, ...imageTransform(fit, 50) }} />
      <div className="absolute inset-0" style={{ background: shade }} />
    </div>
  )
}

// ——— Editable inline text ———
function ET({ id, value, onChange, editMode, style, multiline = false, as: Tag = 'span' }: {
  id: string
  value: string; onChange: (v: string) => void; editMode: boolean
  style?: React.CSSProperties; multiline?: boolean; as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4'
}) {
  const t = useTranslation()
  const { designFor, selectText, moving, isHidden, isRemoved, duplicateText } = useContext(TextDesignContext)
  const section = useContext(CurrentSection)
  const typography = designFor(id)
  const base: React.CSSProperties = {
    ...style,
    background: editMode && !moving ? 'rgba(255,255,255,0.07)' : 'transparent',
    border: editMode && !moving ? '1px dashed rgba(255,255,255,0.4)' : '1px dashed transparent',
    resize: 'none', width: '100%', minWidth: 0, overflowWrap: 'anywhere',
    cursor: editMode ? 'text' : 'default',
    fontFamily: style?.fontFamily, fontSize: style?.fontSize,
    fontWeight: style?.fontWeight, fontStyle: style?.fontStyle,
    color: style?.color, letterSpacing: style?.letterSpacing,
    textTransform: style?.textTransform as React.CSSProperties['textTransform'],
    textAlign: style?.textAlign as React.CSSProperties['textAlign'],
    lineHeight: style?.lineHeight,
    padding: editMode && !moving ? '3px 7px' : '0', borderRadius: '2px',
    transition: 'border-color 0.2s, background 0.2s',
    ...typography,
  }
  if (isRemoved(id) || ((!editMode || moving) && isHidden(id))) return null
  if (!editMode || moving) return <Tag data-text-target={id} tabIndex={moving ? 0 : undefined}
    aria-describedby={moving ? 'text-move-instructions' : undefined}
    className="focus-visible:outline-2 focus-visible:outline-white" style={{ ...base, display: 'block', whiteSpace: 'pre-wrap' }}>{editMode ? value : t(value)}<TextMoveHandle id={id} /></Tag>
  const fieldProps = { 'aria-label': value.trim().slice(0, 70) || 'Texto editable', onFocus: () => selectText(id), 'data-nopen': true, className: 'min-h-11 focus-visible:outline-2 focus-visible:outline-white' }
  const field = multiline
    ? <textarea {...fieldProps} value={value} onChange={e => onChange(e.target.value)} rows={3}
        style={{ ...base, fieldSizing: 'content', display: 'block' }} />
    : <input {...fieldProps} value={value} onChange={e => onChange(e.target.value)} style={{ ...base, display: 'block' }} />
  if (id.startsWith('extra-')) return field
  return (
    <div className="w-full min-w-0 flex-1" data-nopen>
      {field}
      <div className="my-1 flex flex-wrap gap-1">
        {section && <button type="button" className={originalActionClass} onClick={() => duplicateText(section, id, value)}>Duplicar texto</button>}
        <RemoveOriginal id={id} label={value.trim().slice(0, 60) || 'texto'}>Eliminar texto</RemoveOriginal>
      </div>
    </div>
  )
}

// ——— Editable image (upload or URL) ———
function ImgEditor({ src, onSrc, alt, imgStyle, editMode, overlayStyle, label = '📷' }: {
  src: string; onSrc: (s: string) => void; alt: string
  imgStyle: React.CSSProperties; editMode: boolean
  overlayStyle?: React.CSSProperties; label?: string
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [showUrl, setShowUrl] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const s: React.CSSProperties = {
    fontFamily: "'Crimson Text', serif", fontSize: '10px', letterSpacing: '0.12em',
    textTransform: 'uppercase', background: 'rgba(0,0,0,0.55)',
    border: '1px solid rgba(255,255,255,0.3)', color: '#fff',
    padding: '4px 10px', cursor: 'pointer',
  }
  return (
    <div style={{ position: 'relative', display: 'inline-block', width: '100%' }}>
      <SiteImage src={src} alt={alt} style={imgStyle} />
      {editMode && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.50)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '7px', padding: '8px', ...overlayStyle }}>
          <button onClick={() => fileRef.current?.click()} style={s}>{label} Subir foto</button>
          {showUrl ? (
            <div style={{ display: 'flex', gap: '4px', width: '90%' }}>
              <input autoFocus value={urlDraft} onChange={e => setUrlDraft(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { onSrc(urlDraft); setShowUrl(false); setUrlDraft('') } }}
                placeholder="https://..."
                style={{ flex: 1, fontSize: '10px', padding: '4px 6px', background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.4)', color: '#fff', outline: 'none' }} />
              <button onClick={() => { onSrc(urlDraft); setShowUrl(false); setUrlDraft('') }} style={{ ...s, padding: '4px 8px' }}>✓</button>
              <button onClick={() => { setShowUrl(false); setUrlDraft('') }} style={{ ...s, padding: '4px 8px' }}>✕</button>
            </div>
          ) : (
            <button onClick={() => setShowUrl(true)} style={s}>🔗 Pegar URL</button>
          )}
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) { onSrc(URL.createObjectURL(f)); e.target.value = '' } }} />
        </div>
      )}
    </div>
  )
}

// ——— Edit overlay for section background images ———
function BgEditOverlay({ onSrc, src, backgroundId, label }: {
  onSrc: (s: string) => void; src: string; backgroundId?: string; label?: string
}) {
  const section = useContext(CurrentSection)
  const adjustment = useImageFit(`background-${backgroundId ?? section}`)
  const fileRef = useRef<HTMLInputElement>(null)
  const [showUrl, setShowUrl] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const s: React.CSSProperties = {
    fontFamily: "'Crimson Text', serif", minHeight: '44px', fontSize: '14px', letterSpacing: '0.05em',
    textTransform: 'uppercase', background: 'rgba(0,0,0,0.72)',
    border: '1px solid rgba(255,255,255,0.45)', color: '#fff',
    padding: '7px 16px', cursor: 'pointer',
  }
  return (
    <div style={{ position: 'absolute', bottom: '24px', left: 0, right: 0, zIndex: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'none' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pointerEvents: 'all' }}>
        <button onClick={() => fileRef.current?.click()} style={s}>📷 {label ?? 'Cambiar imagen de fondo'}</button>
        {showUrl ? (
          <div style={{ display: 'flex', gap: '6px' }}>
            <input autoFocus aria-label="URL de la imagen de fondo" value={urlDraft} onChange={e => setUrlDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { onSrc(urlDraft); setShowUrl(false); setUrlDraft('') } }}
              placeholder="https://..."
              className={`${blockControl} w-[min(17.5rem,calc(100vw-7rem))]`} />
            <button aria-label="Aplicar URL del fondo" className="min-w-11 focus-visible:outline-2 focus-visible:outline-white" onClick={() => { onSrc(urlDraft); setShowUrl(false); setUrlDraft('') }} style={{ ...s, padding: '5px 10px' }}>✓</button>
            <button aria-label="Cancelar URL del fondo" className="min-w-11 focus-visible:outline-2 focus-visible:outline-white" onClick={() => { setShowUrl(false); setUrlDraft('') }} style={{ ...s, padding: '5px 10px' }}>✕</button>
          </div>
        ) : (
          <button onClick={() => setShowUrl(true)} style={s}>🔗 Pegar URL de imagen</button>
        )}
        {src.trim() && <ImageFitControls {...adjustment} label="Ajustar fondo" floating />}
      </div>
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; if (f) { onSrc(URL.createObjectURL(f)); e.target.value = '' } }} />
    </div>
  )
}

// ——— Hero button with editable label + URL ———
function HeroBtn({ label, onLabel, url, onUrl, editMode, btnStyle, fallbackScroll, hoverIn, hoverOut }: {
  label: string; onLabel: (v: string) => void; url: string; onUrl: (v: string) => void
  editMode: boolean; btnStyle: React.CSSProperties; fallbackScroll: string
  hoverIn: (e: React.MouseEvent<HTMLButtonElement>) => void
  hoverOut: (e: React.MouseEvent<HTMLButtonElement>) => void
}) {
  const handleClick = () => {
    if (editMode) return
    if (url.trim()) window.open(url.trim(), '_blank', 'noopener,noreferrer')
    else document.getElementById(fallbackScroll)?.scrollIntoView({ behavior: 'smooth' })
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
      <button onClick={handleClick} style={btnStyle} onMouseEnter={hoverIn} onMouseLeave={hoverOut}>
        {label}
      </button>
      {editMode && (
        <div style={{ width: '100%' }}>
          <input value={label} onChange={e => onLabel(e.target.value)} placeholder="Texto del botón"
            style={{ display: 'block', width: '100%', marginBottom: '4px', fontSize: '11px', padding: '3px 8px', background: 'rgba(255,255,255,0.08)', border: '1px dashed rgba(255,255,255,0.4)', color: '#fff', outline: 'none', textAlign: 'center', fontFamily: "'Crimson Text', serif" }} />
          <input value={url} onChange={e => onUrl(e.target.value)} placeholder="URL del enlace (opcional)"
            style={{ display: 'block', width: '100%', fontSize: '11px', padding: '3px 8px', background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(255,255,255,0.25)', color: 'rgba(255,255,255,0.6)', outline: 'none', textAlign: 'center', fontFamily: "'Crimson Text', serif" }} />
        </div>
      )}
    </div>
  )
}

const whiteOutlineBtn: React.CSSProperties = {
  fontFamily: "'Crimson Text', serif", fontSize: '13px', letterSpacing: '0.2em',
  textTransform: 'uppercase', background: 'transparent', border: '1px solid rgba(255,255,255,0.7)',
  color: '#ffffff', padding: '14px 40px', cursor: 'pointer', transition: 'all 0.3s ease',
}
const ghostBtn: React.CSSProperties = {
  fontFamily: "'Crimson Text', serif", fontSize: '13px', letterSpacing: '0.2em',
  textTransform: 'uppercase', background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.7)',
  padding: '14px 40px', cursor: 'pointer', transition: 'all 0.3s ease',
}
const editBarBtn: React.CSSProperties = {
  background: 'transparent', border: '1px solid rgba(255,255,255,0.2)',
  color: 'rgba(255,255,255,0.65)', cursor: 'pointer',
  fontFamily: "'Crimson Text', serif", fontSize: '11px',
  letterSpacing: '0.15em', textTransform: 'uppercase',
  padding: '7px 16px', transition: 'all 0.2s',
}
const miniInput: React.CSSProperties = {
  fontSize: '11px', padding: '3px 6px', background: 'rgba(255,255,255,0.08)',
  border: '1px dashed rgba(255,255,255,0.3)', color: 'rgba(255,255,255,0.6)',
  outline: 'none', fontFamily: "'Crimson Text', serif",
}

// ——— Team photo with drag-to-reposition ———
function TeamPhoto({ member, index, editMode, onSrc }: {
  member: TeamMember; index: number; editMode: boolean
  onSrc: (s: string) => void
}) {
  const adjustment = useImageFit(`team-image-${index}`)
  const pan = useImagePan(editMode, adjustment)
  const fileRef = useRef<HTMLInputElement>(null)
  const [showUrl, setShowUrl] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const bs: React.CSSProperties = {
    fontFamily: "'Crimson Text', serif", fontSize: '10px',
    background: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.4)',
    color: '#fff', padding: '3px 8px', cursor: 'pointer', letterSpacing: '0.1em',
  }
  if (!member.img && !editMode) return null
  return (
    <div className="mb-5">
      {member.img && <div {...pan} className={`inline-block size-[140px] overflow-hidden rounded-full bg-[#211914] ${editMode ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}>
        <SiteImage src={member.img} alt={member.name} draggable={false} className="h-full w-full object-cover object-[50%_20%]"
          style={{ filter: 'grayscale(25%) contrast(1.05)', ...imageTransform(adjustment.fit, 20) }} />
      </div>}
      {editMode && (
        <div className="flex flex-wrap justify-center gap-1">
          <button aria-label={`Subir foto de ${member.name}`} className="min-h-11 min-w-11 focus-visible:outline-2 focus-visible:outline-white" onClick={() => fileRef.current?.click()} style={bs}>📷</button>
          {member.img && <button aria-label="Quitar foto" className="min-h-11 min-w-11 focus-visible:outline-2 focus-visible:outline-white" onClick={() => onSrc('')} style={bs}>✕</button>}
          {showUrl ? (
            <input autoFocus aria-label="URL de la foto" value={urlDraft} onChange={e => setUrlDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { onSrc(urlDraft.trim()); setShowUrl(false); setUrlDraft('') } }}
              placeholder="https://..."
              className="min-h-11 min-w-0 max-w-full border border-white/40 bg-black px-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-white" />
          ) : (
            <button aria-label="Pegar URL de la foto" className="min-h-11 min-w-11 focus-visible:outline-2 focus-visible:outline-white" onClick={() => setShowUrl(true)} style={bs}>🔗</button>
          )}
        </div>
      )}
      {editMode && member.img && <div className="mx-auto mt-2 max-w-xs"><ImageFitControls {...adjustment} label="Ajustar foto" /></div>}
      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; if (f) { onSrc(URL.createObjectURL(f)); e.target.value = '' } }} />
    </div>
  )
}

// ——— Draggable floating image ———
function FloatingLogo({ img, onUpdate, onRemove, editMode }: {
  img: FloatingImg; onUpdate: (p: Partial<FloatingImg>) => void; onRemove: () => void; editMode: boolean
}) {
  const drag = useRef<{ pointer: number; resize: boolean; x: number; y: number; img: FloatingImg } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [showUrl, setShowUrl] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')

  const move = (x: number, y: number) => onUpdate({ x: limit(x, 0, window.innerWidth - 96), y: limit(y, 0, window.innerHeight - 96) })
  const resize = (w: number) => onUpdate({ w: limit(w, 96, Math.max(96, window.innerWidth - img.x)) })
  const start = (e: ReactPointerEvent<HTMLElement>, resizing: boolean) => {
    if (!editMode || e.button !== 0 || !e.isPrimary) return
    drag.current = { pointer: e.pointerId, resize: resizing, x: e.clientX, y: e.clientY, img }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const bs: React.CSSProperties = {
    fontFamily: "'Crimson Text', serif", fontSize: '10px', letterSpacing: '0.1em',
    background: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.4)',
    color: '#fff', padding: '3px 8px', cursor: 'pointer', textTransform: 'uppercase',
  }

  return (
    <div className={`fixed select-none ${editMode ? 'z-[60]' : 'z-[35]'}`} style={{ left: `min(${img.x}px, calc(100vw - 96px))`, top: `min(${img.y}px, calc(100dvh - 96px))`, width: `min(${img.w}px, max(96px, calc(100vw - ${img.x}px)))` }}
      onPointerMove={e => {
        const active = drag.current
        if (!editMode || active?.pointer !== e.pointerId) return
        const dx = e.clientX - active.x
        if (active.resize) resize(active.img.w + dx)
        else move(active.img.x + dx, active.img.y + e.clientY - active.y)
      }}
      onLostPointerCapture={() => { drag.current = null }}>
      <div className={editMode ? 'touch-none cursor-move' : undefined} onPointerDown={e => start(e, false)}>
        {img.src ? <SiteImage src={img.src} alt="" draggable={false} className="block max-h-[min(60dvh,32rem)] w-full object-contain" /> : (
          <div className="grid aspect-square w-full place-items-center border-2 border-dashed border-white/40 bg-[#211914] p-2 text-center text-sm text-white">Agregar imagen</div>
        )}
      </div>
      {editMode && (
        <>
          <div className={`absolute inset-x-0 flex max-h-[40dvh] flex-wrap items-center gap-1 overflow-y-auto bg-[#15100d] p-1 ${img.y > window.innerHeight / 2 ? 'bottom-full' : 'top-full'}`}>
            <button type="button" aria-label="Mover imagen flotante con las flechas" title="Mover: arrastra o usa las flechas"
              className={`min-w-11 touch-none cursor-move ${originalActionClass}`} onPointerDown={e => start(e, false)}
              onKeyDown={e => {
                const vector = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
                if (!vector) return
                e.preventDefault()
                move(img.x + vector[0] * 8, img.y + vector[1] * 8)
              }}>✥</button>
            <button type="button" aria-label="Cambiar tamaño de la imagen con las flechas" title="Cambiar tamaño: arrastra o usa las flechas"
              className={`min-w-11 touch-none cursor-ew-resize ${originalActionClass}`} onPointerDown={e => start(e, true)}
              onKeyDown={e => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
                e.preventDefault()
                resize(img.w + (e.key === 'ArrowLeft' ? -8 : 8))
              }}>↔</button>
            <button type="button" aria-label="Subir imagen flotante" className={originalActionClass} onClick={() => fileRef.current?.click()}>Subir</button>
            <button type="button" aria-label="Quitar imagen flotante" className={originalActionClass} onClick={onRemove}>Quitar</button>
            {showUrl ? (
              <label className="grid w-full gap-1 text-sm">URL de la imagen
                <input autoFocus value={urlDraft} onChange={e => setUrlDraft(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { onUpdate({ src: urlDraft.trim() }); setShowUrl(false); setUrlDraft('') } }}
                  placeholder="https://..." className={blockControl} />
                <button type="button" className={originalActionClass} onClick={() => { onUpdate({ src: urlDraft.trim() }); setShowUrl(false); setUrlDraft('') }}>Aplicar</button>
              </label>
            ) : (
              <button type="button" className={originalActionClass} onClick={() => setShowUrl(true)}>Pegar URL</button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) { onUpdate({ src: URL.createObjectURL(f) }); e.target.value = '' } }} />
        </>
      )}
    </div>
  )
}

function SectionTitle({ id, label, title, editMode, onTitle, onLabel, labelBelow = false }: {
  id: string; label?: string; title: string; editMode: boolean; onTitle: (v: string) => void; onLabel?: (v: string) => void; labelBelow?: boolean
}) {
  const { isRemoved } = useContext(TextDesignContext)
  if (isRemoved(`${id}-title`) && (!onLabel || isRemoved(`${id}-label`))) return null
  const caption = onLabel && <ET id={`${id}-label`} value={label ?? ''} onChange={onLabel} editMode={editMode} as="p"
    style={{ fontFamily: "'Crimson Text', serif", fontSize: '14px', letterSpacing: '0.24em', textTransform: 'uppercase', color: '#dedbd6', marginBottom: labelBelow ? '18px' : '12px' }} />
  return (
    <div style={{ textAlign: 'center', marginBottom: '56px' }}>
      {!labelBelow && caption}
      <ET id={`${id}-title`} value={title} onChange={onTitle} editMode={editMode} as="h2"
        style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(28px,4vw,48px)', fontWeight: 500, fontStyle: 'italic', color: '#ffffff', lineHeight: 1.2, marginBottom: '14px' }} />
      {labelBelow && caption}
      <Ornament id={`${id}-heading-line`} label={`${PAGE_SECTIONS.find(section => section.id === id)?.label ?? id} · línea del título`} className="mx-auto h-px w-12" />
    </div>
  )
}

const SERVICE_INK = '#f8efe2'
const SERVICE_TEXT: React.CSSProperties = { color: '#e3d6c6', fontFamily: 'system-ui, sans-serif', fontSize: '15px', lineHeight: 1.65 }
const SERVICE_RULE = '#bd9e71'

const SERVICE_PHOTOS = {
  'ceremonies-title': { src: serviceCeremonyPhoto, alt: 'Capilla de madera con flores blancas y luz natural' },
  'service-velatorio-title': { src: serviceWakePhoto, alt: 'Sala de velatorio con sillones claros e iluminación cálida' },
  'local-title': { src: serviceHearsePhoto, alt: 'Carroza funeraria negra frente a un edificio de piedra' },
  'paperwork-title': { src: servicePaperworkPhoto, alt: 'Documentos y una pluma sobre un escritorio de madera' },
  'transfer-title': { src: serviceTransferPhoto, alt: 'Carretera entre montañas de la Patagonia al atardecer' },
  general: { src: serviciosRosa, alt: 'Rosa blanca a la luz de las velas' },
}
type ServicePhotoId = keyof typeof SERVICE_PHOTOS
type ServicePhoto = { src: string; alt: string }
const SERVICE_BADGES: Partial<Record<string, string>> = {
  'ceremonies-title': 'A medida',
  'service-velatorio-title': 'Punta Arenas',
  'local-title': 'Cobertura regional',
  'paperwork-title': 'Orientación',
  'transfer-title': 'Nacional e internacional',
}

function ServiceAccordionRow({ id, blockId, title, onTitle, editMode, children, photo, active, onPreview }: {
  id: string; blockId: string; title: string; onTitle: (value: string) => void; editMode: boolean; children: ReactNode
  photo: ServicePhoto; active: boolean; onPreview: () => void
}) {
  const t = useTranslation()
  const { isRemoved, isHidden, designFor, moving } = useContext(TextDesignContext)
  const { fit } = useImageFit(`services-portrait-${id}`)
  if (isRemoved(blockId) || (!editMode && (isRemoved(id) || isHidden(id)))) return null
  return <div className="relative pl-5 sm:pl-6" data-text-boundary>
    <span aria-hidden="true" className={`absolute top-[26px] left-0 z-[1] size-2 -translate-x-1/2 rounded-full ring-[3px] ring-[#17120e] ${active ? 'bg-[#e3bd80]' : 'bg-[#a99072]'}`} />
    <Ornament id={`${id}-rule`} label={`Servicios · línea de ${title}`} color={SERVICE_RULE} opacity={32}
      className="absolute inset-x-4 bottom-0 z-[1] ml-5 h-px" />
    <details className={`group rounded-lg border ${active ? 'border-[#9a7952] bg-[#2b2118]' : 'border-transparent open:border-[#786448] open:bg-[#231b14]'}`}
      name="servicios-desplegables" open={id === 'ceremonies-title'}>
      <summary onPointerEnter={event => { if (!editMode && event.pointerType === 'mouse') onPreview() }}
        onFocus={() => { if (!editMode) onPreview() }} onClick={onPreview}
        className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg py-1 pr-1 pl-3 text-[#f8efe2] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#efc98d] sm:pl-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <span data-text-target={id} tabIndex={moving ? 0 : undefined} className="relative min-w-0 wrap-anywhere font-['Playfair_Display',Georgia,serif] text-[clamp(1.0625rem,1.44vw,1.3rem)] leading-tight [font-variant:small-caps]"
            style={designFor(id)}>{t(isRemoved(id) ? 'Título eliminado' : title)}<TextMoveHandle id={id} /></span>
          {SERVICE_BADGES[id] && <span className="rounded-full bg-[#3b2e21] px-2.5 py-1 font-sans text-xs leading-tight text-[#efdbac]">{t(SERVICE_BADGES[id]!)}</span>}
        </span>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center text-xl font-normal text-[#e3bd80]">
          <span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span>
        </span>
      </summary>
      <div className="grid min-w-0 gap-3 px-3 pb-4 sm:px-4">
        {editMode && !moving && <>
          <ET id={id} value={title} onChange={onTitle} editMode style={{ ...SERVICE_TEXT, borderColor: '#819396' }} />
          <div className="inline-flex has-[button]:rounded-md has-[button]:bg-[#201914]"><RemoveOriginal id={blockId} label={`servicio ${title}`}>Quitar servicio</RemoveOriginal></div>
        </>}
        {children}
        {!editMode && !isRemoved('block-services-portrait') && <div className="relative aspect-[4/3] w-full max-w-sm overflow-hidden rounded-lg bg-[#201914] lg:hidden">
          <SiteImage src={photo.src} alt={photo.alt} loading="lazy" className="absolute inset-0 size-full object-cover" style={imageTransform(fit, 50)} />
        </div>}
      </div>
    </details>
  </div>
}

function ServicesPortrait({ src, onSrc, alt, onAlt, detailSrc, onDetailSrc, caption, onCaption, editMode, photoId, options, onPreview }: {
  src: string; onSrc: (value: string) => void; alt: string; onAlt: (value: string) => void;
  detailSrc: string; onDetailSrc: (value: string) => void
  caption: string; onCaption: (value: string) => void; editMode: boolean
  photoId: ServicePhotoId; options: { id: ServicePhotoId; title: string }[]; onPreview: (id: ServicePhotoId) => void
}) {
  const t = useTranslation()
  const { isRemoved } = useContext(TextDesignContext)
  const adjustment = useImageFit(`services-portrait-${photoId}`)
  const pan = useImagePan(editMode, adjustment)
  if (isRemoved('block-services-portrait')) return null
  return <figure className={`mx-auto w-full max-w-[490px] lg:col-start-2 lg:row-span-2 lg:row-start-1 ${editMode ? '' : 'hidden lg:block'}`}>
    <div className="relative px-[8%] pl-[13%] lg:pl-[14%]">
      <div {...pan} className={`relative isolate aspect-[7/10] overflow-hidden rounded-t-[50%_34%] rounded-b-[16px] bg-[#49382c] ${editMode ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}>
        <SiteImage src={src} alt={alt} draggable={false} className="absolute inset-0 size-full object-cover" style={imageTransform(adjustment.fit, 50)} />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute bottom-[7%] left-0 aspect-[4/5] w-[35%] overflow-hidden rounded-xl border-4 border-[#8c7354] bg-[#49382c] shadow-[0_8px_24px_#0a0705a0]">
        <SiteImage src={detailSrc} alt="" className="size-full object-cover" />
      </div>
      {!isRemoved('services-photo-caption') && <div className="pointer-events-none absolute right-0 bottom-[6%] flex w-[61%] items-center gap-2 rounded-xl bg-[#15343d] p-3 text-white shadow-lg xl:gap-3 xl:p-4">
        <span aria-hidden="true" className="hidden size-9 shrink-0 place-items-center rounded-full border border-[#b29b73] text-[#e8cd9d] xl:grid">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7.4 3.5 10 8l-2 2a14 14 0 0 0 6 6l2-2 4.5 2.6-.6 3.1c-.1.7-.8 1.2-1.5 1.2A17.5 17.5 0 0 1 3.1 5.6c0-.7.5-1.4 1.2-1.5z" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="mb-1 font-sans text-xs leading-snug font-semibold tracking-wide text-[#efdbac] uppercase">{t('Asistencia inmediata 24/7')}</p>
          <ET id="services-photo-caption" value={caption} onChange={onCaption} editMode={false}
            style={{ fontFamily: 'system-ui, sans-serif', fontSize: '14px', color: '#fff', lineHeight: 1.45 }} />
        </div>
      </div>}
    </div>
    <figcaption className="mt-4 px-5 text-center font-sans text-sm text-[#e3d6c6]">{t('Atención permanente en la Región de Magallanes')}</figcaption>
    {editMode && <div className="mt-4 grid gap-3 rounded border border-[#b8a697]/65 bg-[#201914] p-4 text-sm text-[#f5f0e8]">
      <label className="grid gap-1">Servicio cuya foto estás editando
        <select value={photoId} onChange={event => {
          const option = options.find(item => item.id === event.currentTarget.value)
          if (option) onPreview(option.id)
        }} className="min-h-11 w-full min-w-0 rounded border border-[#b8a697]/65 bg-[#201914] px-2 focus-visible:outline-2 focus-visible:outline-white">
          {options.map(option => <option key={option.id} value={option.id}>{option.title}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Cambiar foto del servicio
        <input type="file" accept="image/*" className="min-h-11 w-full min-w-0 rounded border border-[#b8a697]/65 p-2 focus-visible:outline-2 focus-visible:outline-white" onChange={event => {
          const file = event.currentTarget.files?.[0]
          if (file) onSrc(URL.createObjectURL(file))
          event.currentTarget.value = ''
        }} />
      </label>
      <label className="grid gap-1">Cambiar foto pequeña
        <input type="file" accept="image/*" className="min-h-11 w-full min-w-0 rounded border border-[#b8a697]/65 p-2 focus-visible:outline-2 focus-visible:outline-white" onChange={event => {
          const file = event.currentTarget.files?.[0]
          if (file) onDetailSrc(URL.createObjectURL(file))
          event.currentTarget.value = ''
        }} />
      </label>
      <label className="grid gap-1">Descripción de la foto
        <input className="min-h-11 min-w-0 rounded border border-[#b8a697]/65 px-2 focus-visible:outline-2 focus-visible:outline-white" value={alt} onChange={event => onAlt(event.target.value)} />
      </label>
      {!isRemoved('services-photo-caption') && <ET id="services-photo-caption" value={caption} onChange={onCaption} editMode style={{ color: '#f5f0e8', borderColor: '#819396' }} />}
      <ImageFitControls {...adjustment} />
      <div><RemoveOriginal id="block-services-portrait" label="imagen en arco de Servicios">Quitar imagen</RemoveOriginal></div>
    </div>}
  </figure>
}

type TeamMember = { name: string; role: string; img: string }
type FloatingImg = { src: string; x: number; y: number; w: number }
type Convenio = { name: string; desc: string; category?: string }
type Stat = { value: string; label: string }
type CatItem = {
  name: string; desc: string; img: string
  summary?: string; badge?: string; tags?: string[]; action?: string; wide?: boolean
}

const INITIAL_CATALOG: CatItem[] = [
  { name: 'Ataúdes de ebanistería', desc: 'Modelos en distintos materiales y estilos, con acabados clásicos y contemporáneos.', img: catalogCasketPhoto, summary: 'Distintos materiales, estilos y acabados', badge: 'Ebanistería', tags: ['Clásicos', 'Contemporáneos'], action: 'Ver modelos y acabados' },
  { name: 'Ánforas y urnas', desc: 'Piezas en cerámica, mármol y bronce para preservar la memoria con respeto.', img: catalogUrnPhoto, summary: 'Cerámica, mármol y bronce', badge: 'Artesanal y memorial', tags: ['Mármol', 'Bronce', 'Cerámica'], action: 'Ver colección de urnas' },
  { name: 'Flota de carrozas y acompañamiento', desc: 'Vehículos de alta gama para un traslado digno y solemne.', img: catalogFleetPhoto, summary: 'Vehículos de alta gama para un traslado digno', badge: 'Flota de honor', tags: ['Mercedes-Benz · Lincoln'], action: 'Conocer la flota', wide: true },
]

type AboutContent = { title: string; label: string; first: string; second: string; background: string; stats: Stat[] }

function initialAbout(): AboutContent {
  return {
    title: 'Acerca de Nosotros',
    label: 'Nuestra Historia',
    first: 'Funeraria Jesús Nazareno nació en junio de 2001 como un proyecto familiar guiado por el compromiso y la cercanía. A lo largo de los años, gracias a la confianza de la comunidad, nos hemos consolidado como un referente de prestigio, destacando por nuestra responsabilidad, seriedad y una atención personalizada brindada directamente por sus propios dueños en los momentos más difíciles.',
    second: 'Para honrar la memoria de sus seres queridos con la dignidad que merecen, contamos con una flota de modernas carrozas fúnebres de alta gama, importadas desde Estados Unidos y España, incluyendo prestigiosas marcas como Lincoln y Mercedes-Benz.',
    background: '',
    stats: [
      { value: '2001', label: 'Año de fundación' },
      { value: '24h', label: 'Atención continua' },
      { value: '+25', label: 'Años de experiencia' },
    ],
  }
}

function AboutSection({ id, content, editMode, onChange }: {
  id: AboutId; content: AboutContent; editMode: boolean
  onChange: (update: (current: AboutContent) => AboutContent) => void
}) {
  const { isHidden, isRemoved } = useContext(TextDesignContext)
  const setField = (field: 'title' | 'label' | 'first' | 'second' | 'background', value: string) =>
    onChange(current => ({ ...current, [field]: value }))
  const setStat = (index: number, field: keyof Stat, value: string) =>
    onChange(current => ({ ...current, stats: current.stats.map((stat, i) => i === index ? { ...stat, [field]: value } : stat) }))

  return (
    <section id={id} className="relative flex min-h-[80vh] items-center">
      <SectionBackdrop src={content.background} shade="rgba(8,6,4,0.68)" filter="grayscale(30%) contrast(1.05)" />
      {editMode && <BgEditOverlay src={content.background} onSrc={value => setField('background', value)} />}
      <div className="relative z-[2] w-full px-[clamp(24px,8vw,120px)] py-[clamp(80px,10vw,140px)] text-center">
        {editMode && <p className="mb-4 text-sm font-semibold text-[#dedbd6]">{id === 'acerca' ? 'Original · aparece en el menú' : 'Copia final · no aparece en el menú'}</p>}
        <SectionTitle id={id} label={content.label} title={content.title} editMode={editMode}
          onTitle={value => setField('title', value)} onLabel={value => setField('label', value)} labelBelow />
        <div className="mx-auto max-w-[780px]">
          {(editMode || !isHidden(`${id}-first`)) && <ET id={`${id}-first`} value={content.first} onChange={value => setField('first', value)} editMode={editMode} multiline
            style={{ fontFamily: "'Crimson Text', serif", fontSize: 'clamp(17px,1.8vw,21px)', lineHeight: '1.9', color: '#f2ede8', textAlign: 'center', marginBottom: '32px' }} />}
          {!isRemoved(`${id}-second`) && (editMode || !isHidden(`${id}-second`)) && <div className="relative mb-12 py-7">
            <Ornament id={`${id}-paragraph-top`} label={`${id === 'acerca' ? 'Acerca de Nosotros' : 'Acerca de Nosotros · copia final'} · línea superior del párrafo`} opacity={15} className="absolute inset-x-0 top-0 h-px" />
            <Ornament id={`${id}-paragraph-bottom`} label={`${id === 'acerca' ? 'Acerca de Nosotros' : 'Acerca de Nosotros · copia final'} · línea inferior del párrafo`} opacity={15} className="absolute inset-x-0 bottom-0 h-px" />
            <ET id={`${id}-second`} value={content.second} onChange={value => setField('second', value)} editMode={editMode} multiline
              style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(16px,1.6vw,19px)', fontStyle: 'italic', lineHeight: '1.9', color: '#dedbd6', textAlign: 'center' }} />
          </div>}
          <div className="grid grid-cols-1 gap-y-4 sm:grid-cols-3">
            {content.stats.map((stat, i) => ({ stat, i })).filter(({ i }) => !isRemoved(`block-${id}-stat-${i}`)).map(({ stat, i }, position, visible) => (
              <div key={i} className="relative min-w-0 px-6 text-center">
                <ET id={`${id}-stat-${i}-value`} value={stat.value} onChange={value => setStat(i, 'value', value)} editMode={editMode}
                  style={{ fontFamily: "'Playfair Display', serif", fontSize: '40px', fontWeight: 500, color: '#ffffff', lineHeight: '1', textAlign: 'center' }} />
                <ET id={`${id}-stat-${i}-label`} value={stat.label} onChange={value => setStat(i, 'label', value)} editMode={editMode}
                  style={{ fontFamily: "'Crimson Text', serif", fontSize: '14px', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#dedbd6', textAlign: 'center' }} />
                {position < visible.length - 1 && <Ornament id={`${id}-stat-${i}-divider`} vertical opacity={15}
                  label={`${id === 'acerca' ? 'Acerca de Nosotros' : 'Acerca de Nosotros · copia final'} · línea junto a ${stat.label || `estadística ${i + 1}`}`}
                  className="absolute inset-y-0 right-0 z-10 hidden w-px sm:block" />}
                {editMode && <RemoveOriginal id={`block-${id}-stat-${i}`} label={`estadística ${stat.label}`}>Eliminar estadística</RemoveOriginal>}
              </div>
            ))}
          </div>
          {editMode && <button type="button" className={`mt-4 ${originalActionClass}`} onClick={() =>
            onChange(current => ({ ...current, stats: [...current.stats, { value: '', label: 'Nueva estadística' }] }))}>Agregar estadística</button>}
        </div>
      </div>
    </section>
  )
}

const BLOCK_LABELS = { text: 'Texto', image: 'Imagen', link: 'Enlace' } as const
type BlockKind = keyof typeof BLOCK_LABELS
type ContentBlock = { id: number; kind: BlockKind; text: string; url: string; alt: string }

function blockUrl(value: string, kind: BlockKind) {
  const url = value.trim()
  if (kind === 'link' && /^#[\w-]+$/.test(url)) return url
  if (kind === 'image' && /^data:image\/(?:png|jpe?g|webp|gif|avif|svg\+xml);base64,/i.test(url)) return url
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href
  } catch { /* Leave incomplete or invalid URLs unpublished. */ }
  return ''
}

const blockControl = 'min-h-11 rounded border border-white/40 bg-[#201914] px-3 text-sm text-white focus-visible:outline-2 focus-visible:outline-white'

function SectionContentBlocks({ label, items, editMode, onAdd, onUpdate, onRemove }: {
  label: string; items: ContentBlock[]; editMode: boolean
  onAdd: (kind: BlockKind) => number; onUpdate: (id: number, patch: Partial<ContentBlock>) => void; onRemove: (id: number) => void
}) {
  const { designFor, isHidden, moving } = useContext(TextDesignContext)
  const listRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const pendingFocus = useRef<number | null>(null)
  useEffect(() => {
    if (pendingFocus.current === null) return
    listRef.current?.querySelector<HTMLElement>(`[data-block="${pendingFocus.current}"] input, [data-block="${pendingFocus.current}"] textarea, [data-block="${pendingFocus.current}"] [data-text-target]`)?.focus()
    pendingFocus.current = null
  }, [items])

  const visible = items.filter(block => editMode || (block.kind === 'image'
    ? Boolean(blockUrl(block.url, block.kind))
    : Boolean(block.text.trim()) && !isHidden(`extra-${block.id}`) && (block.kind !== 'link' || Boolean(blockUrl(block.url, block.kind)))))
  if (!editMode && !visible.length) return null
  return (
    <div ref={listRef} className="mx-auto grid w-full max-w-4xl gap-4 px-6 pb-12" aria-label={`Bloques adicionales de ${label}`} role="group">
      {visible.map(block => {
        const textId = `extra-${block.id}`
        const href = blockUrl(block.url, block.kind)
        const caption = block.kind === 'link' ? 'Texto del enlace' : 'Texto del bloque'
        return (
          <article key={block.id} data-block={block.id} data-text-boundary
            className="min-w-0 rounded border border-white/20 bg-white/[0.04] p-4 sm:p-6">
            {editMode && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white">Bloque de {BLOCK_LABELS[block.kind].toLowerCase()}</span>
              <button type="button" className={blockControl} onClick={() => { onRemove(block.id); addRef.current?.focus() }}>
                Eliminar bloque
              </button>
            </div>}
            {block.kind === 'image' ? <>
              {editMode && <div className="mb-3 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  URL de la imagen
                  <input type="url" className={blockControl} placeholder="https://..." value={block.url.startsWith('data:') ? '' : block.url}
                    onChange={e => onUpdate(block.id, { url: e.target.value })} />
                </label>
                <label className="grid gap-1 text-sm">
                  Subir imagen
                  <input type="file" accept="image/*" className={`${blockControl} py-2`} onChange={e => {
                    const file = e.currentTarget.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => { if (typeof reader.result === 'string') onUpdate(block.id, { url: reader.result }) }
                    reader.readAsDataURL(file)
                    e.currentTarget.value = ''
                  }} />
                </label>
                <label className="grid gap-1 text-sm sm:col-span-2">
                  Descripción de la imagen
                  <input className={blockControl} value={block.alt} onChange={e => onUpdate(block.id, { alt: e.target.value })} />
                </label>
              </div>}
              {href && <ExtraImage id={`block-image-${block.id}`} src={href} alt={block.alt} editMode={editMode} />}
            </> : <>
              {editMode && !moving && <p className="mb-1 text-sm">{caption}</p>}
              {editMode || block.kind === 'text' ? <ET id={textId} value={block.text} onChange={text => onUpdate(block.id, { text })}
                editMode={editMode} multiline={block.kind === 'text'} as="p" style={{ fontSize: '18px', lineHeight: 1.6, color: '#f5f0e8' }} /> :
                <a href={href} className="block min-h-11 break-words py-2 text-lg text-white underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white"
                  style={designFor(textId)}>{block.text}</a>}
              {editMode && block.kind === 'link' && <label className="mt-3 grid gap-1 text-sm">
                URL o sección de destino
                <input className={blockControl} value={block.url} placeholder="https://... o #contacto"
                  onChange={e => onUpdate(block.id, { url: e.target.value })} />
                {block.url.trim() && !href && <span>Escribe una URL que empiece con https:// o un destino como #contacto.</span>}
              </label>}
            </>}
          </article>
        )
      })}
      {editMode && <div className="rounded border border-dashed border-white/35 p-4">
        <p className="mb-2 text-sm font-semibold text-white">Agregar bloque a {label}</p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(BLOCK_LABELS) as BlockKind[]).map(kind => (
            <button key={kind} ref={kind === 'text' ? addRef : undefined} type="button" className={blockControl}
              onClick={() => { pendingFocus.current = onAdd(kind) }}>Agregar {BLOCK_LABELS[kind].toLowerCase()}</button>
          ))}
        </div>
        <p className="sr-only" role="status">{items.length} {items.length === 1 ? 'bloque' : 'bloques'} en {label}</p>
      </div>}
    </div>
  )
}

function ExtraImage({ id, src, alt, editMode }: { id: string; src: string; alt: string; editMode: boolean }) {
  const adjustment = useImageFit(id)
  const pan = useImagePan(editMode, adjustment)
  return <>
    <div {...pan} className={`overflow-hidden rounded ${editMode ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}>
      <SiteImage src={src} alt={alt} draggable={false} className="mx-auto block min-h-10 max-h-[32rem] max-w-full object-contain" style={imageTransform(adjustment.fit)} />
    </div>
    {editMode && <div className="mx-auto mt-3 max-w-xs"><ImageFitControls {...adjustment} /></div>}
  </>
}

type GalleryImage = { id: number; src: string }

type ContactPosition = { x: number; y: number }
const DEFAULT_CONTACT_POSITION: ContactPosition = { x: 100, y: 100 }
const CONTACT_CLOUD = {
  width: 154, height: 62, margin: 12,
  outline: 'M28 58C14 58 4 50 4 38C4 26 13 18 25 18C30 18 34 19 37 21C41 11 50 6 61 6C69 6 76 9 81 14C85 11 90 9 96 9C106 9 114 15 117 23C121 20 126 19 131 20C143 22 150 29 150 39C150 49 142 58 130 58Z',
} as const

function contactNumber(value: string, whatsapp = false) {
  const raw = value.trim()
  if (!/^\+?[\d\s().-]+$/.test(raw)) return ''
  let digits = raw.replace(/\D/g, '')
  const international = raw.startsWith('+') || digits.startsWith('00')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (!international && digits.length === 9) return `56${digits}`
  return new RegExp(whatsapp || international ? '^[1-9]\\d{7,14}$' : '^[1-9]\\d{6,14}$').test(digits) ? digits : ''
}

const CLOUD_SPARKS = [
  { x: 53, y: 19, path: 'M0-6Q1-1 5 0Q1 1 0 6Q-1 1-5 0Q-1-1 0-6Z', motion: 'motion-safe:animate-[crossGlimmer_4.8s_ease-in-out_infinite]' },
  { x: 111, y: 27, path: 'M0-4Q1-1 4 0Q1 1 0 4Q-1 1-4 0Q-1-1 0-4Z', motion: 'motion-safe:animate-[crossGlimmer_5.8s_ease-in-out_1.3s_infinite]' },
  { x: 132, y: 42, path: 'M0-4Q1-1 4 0Q1 1 0 4Q-1 1-4 0Q-1-1 0-4Z', motion: 'motion-safe:animate-[crossGlimmer_5.4s_ease-in-out_.5s_infinite]' },
] as const

function CloudSpark({ index }: { index: number }) {
  const { x, y, path, motion } = CLOUD_SPARKS[index]
  const id = `contact-spark-${index}`
  const ornament = useOrnament(id, `Contáctanos · destello ${index + 1}`, '#fff2d9', 70)
  if (ornament.hidden) return null
  return <g transform={`translate(${x} ${y})`}>
    <g id={`ornament-${id}`} {...ornament.interactions} className={ornament.editable ? 'touch-none focus-visible:outline-2 focus-visible:outline-cyan-300' : undefined}
      style={{ ...ornament.css, transformBox: 'fill-box', transformOrigin: 'center' }}>
      {ornament.editable && <rect x="-12" y="-12" width="24" height="24" fill="transparent" className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing" />}
      <path d={path} fill="currentColor" className={ornament.editable ? undefined : motion}
        stroke={ornament.highlighted ? '#67e8f9' : undefined} />
    </g>
  </g>
}

function FloatingContact({ position, onPosition, whatsapp, phone, positioning }: {
  position: ContactPosition; onPosition: (position: ContactPosition) => void; whatsapp: string; phone: string; positioning: boolean
}) {
  const t = useTranslation()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; start: ContactPosition } | null>(null)
  const expanded = open && !positioning
  const { width, height, margin, outline } = CONTACT_CLOUD
  const horizontalSpace = width + 2 * margin
  const verticalSpace = height + 2 * margin
  const left = `calc(${margin}px + ${position.x / 100} * (100vw - ${horizontalSpace}px))`
  const top = `calc(${margin}px + ${position.y / 100} * (100dvh - ${verticalSpace}px))`
  const panelWidth = 'min(18rem, calc(100vw - 24px))'
  const whatsDigits = contactNumber(whatsapp, true)
  const phoneDigits = contactNumber(phone)
  const shownPhone = phone.trim()
  const internationalPhone = shownPhone.startsWith('+') || shownPhone.replace(/\D/g, '').length >= 9
  const methods = [
    { label: 'WhatsApp', number: whatsapp.trim(), href: whatsDigits ? `https://wa.me/${whatsDigits}` : '' },
    { label: 'Teléfono fijo', number: shownPhone, href: phoneDigits ? `tel:${internationalPhone ? '+' : ''}${phoneDigits}` : '' },
  ]

  useEffect(() => {
    if (positioning) setOpen(false)
  }, [positioning])

  useEffect(() => {
    if (!expanded) return
    const closeOutside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [expanded])

  return (
    <div ref={root} className={`fixed text-[#f5f0e8] ${positioning ? 'z-[70]' : 'z-[32]'}`} style={{ left, top, width, height }}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <button ref={button} type="button" aria-expanded={positioning ? undefined : expanded}
        aria-controls={expanded ? 'floating-contact-options' : undefined}
        aria-label={positioning ? 'Mover botón Contáctanos con las flechas' : undefined}
        onClick={() => { if (!positioning) setOpen(current => !current) }}
        onPointerDown={event => {
          if (!positioning || !event.isPrimary || event.button !== 0) return
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => {
          const active = drag.current
          if (!positioning || active?.id !== event.pointerId) return
          onPosition({
            x: limit(Math.round(active.start.x + 100 * (event.clientX - active.x) / Math.max(1, window.innerWidth - horizontalSpace)), 0, 100),
            y: limit(Math.round(active.start.y + 100 * (event.clientY - active.y) / Math.max(1, window.innerHeight - verticalSpace)), 0, 100),
          })
        }}
        onLostPointerCapture={() => { drag.current = null }}
        onKeyDown={event => {
          if (!positioning) return
          const vectors: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
          const vector = vectors[event.key]
          if (!vector) return
          event.preventDefault()
          const distance = event.shiftKey ? 5 : 1
          onPosition({ x: limit(position.x + vector[0] * distance, 0, 100), y: limit(position.y + vector[1] * distance, 0, 100) })
        }}
        className={`group relative isolate flex h-full w-full items-center justify-center gap-1.5 rounded-[32px] px-3 pt-2 text-base font-semibold text-[#fff9f1] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#e8c8a1] ${positioning ? 'touch-none cursor-grab select-none active:cursor-grabbing' : 'cursor-pointer'}`}>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#17100c]/75 backdrop-blur-[14px] group-hover:bg-[#211811]/80"
          style={{ clipPath: `path("${outline}")` }} />
        <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full">
          <path d={outline} fill="white" fillOpacity=".06" stroke="#e8c8a1" strokeOpacity=".66" strokeWidth="1.1" />
        </svg>
        {positioning && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="relative size-4 shrink-0 text-[#e8c8a1]">
          <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3" />
        </svg>}
        <span className="relative">{t('Contáctanos')}</span>
      </button>
      <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        {CLOUD_SPARKS.map((_, index) => <CloudSpark key={index} index={index} />)}
      </svg>
      {expanded && (
        <div id="floating-contact-options" aria-label={t('Opciones de contacto')} role="group"
          className={`absolute grid gap-1 overflow-y-auto rounded-sm border border-[#b89a76]/60 bg-[#211914] p-2 text-sm shadow-xl ${position.y > 50 ? 'bottom-full mb-2' : 'top-full mt-2'}`}
          style={{ width: panelWidth, maxHeight: 'calc(50dvh - 42px)', left: `calc(clamp(12px, ${left}, calc(100vw - ${panelWidth} - 12px)) - ${left})` }}>
          {methods.map(({ label, number, href }) => href ? (
            <a key={label} href={href} target={label === 'WhatsApp' ? '_blank' : undefined} rel={label === 'WhatsApp' ? 'noopener noreferrer' : undefined}
              className="grid min-h-11 min-w-0 gap-0.5 rounded-sm px-3 py-2 hover:bg-[#38291e] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e8c8a1]">
              <span className="font-semibold">{t(label)}</span>
              <span className="break-all text-[#e1cbb5]">{number}</span>
            </a>
          ) : (
            <div key={label} className="grid gap-0.5 px-3 py-2">
              <span className="font-semibold">{t(label)}</span>
              <span className="text-[#e1cbb5]">{t('Número no disponible')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

type VelatorioPhoto = GalleryImage & { alt: string }

function VelatorioFramePhoto({ src, alt, fit }: { src: string; alt: string; fit: ImageFit }) {
  return (
    <>
      {fit.zoom < 100 && <img src={src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-lg" />}
      <SiteImage src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" style={imageTransform(fit, 50)} />
    </>
  )
}

function VelatorioSection({ title, onTitle, background, onBackground, editMode }: {
  title: string; onTitle: (title: string) => void; background: string; onBackground: (src: string) => void; editMode: boolean
}) {
  const t = useTranslation()
  const [photos, setPhotos] = useState<VelatorioPhoto[]>([])
  const nextPhotoId = useRef(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [slide, setSlide] = useState<{ from: number; forward: boolean } | null>(null)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [url, setUrl] = useState('')
  const [urlError, setUrlError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const index = Math.max(0, photos.findIndex(photo => photo.id === selected))
  const photo = photos[index]
  const adjustment = useImageFit(`velatorio-photo-${photo?.id}`)
  const previous = slide ? photos.find(item => item.id === slide.from) : undefined
  const previousAdjustment = useImageFit(`velatorio-photo-${previous?.id}`)
  const canNavigate = photos.length > 1
  const rotating = canNavigate && !editMode && !paused
  const step = useCallback((offset: number) => {
    if (photos.length < 2) return
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setSlide(animate ? { from: photos[index].id, forward: offset > 0 } : null)
    setSelected(photos[(index + offset + photos.length) % photos.length].id)
  }, [photos, index])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const respectPreference = () => { if (preference.matches) { setPaused(true); setSlide(null) } }
    preference.addEventListener('change', respectPreference)
    return () => preference.removeEventListener('change', respectPreference)
  }, [])

  useEffect(() => {
    if (!rotating) return
    const timer = window.setTimeout(() => step(1), 6000)
    return () => window.clearTimeout(timer)
  }, [rotating, step])

  useEffect(() => {
    if (!canNavigate) return
    for (const offset of [-1, 1]) {
      const preload = new Image()
      preload.src = photos[(index + offset + photos.length) % photos.length].src
    }
  }, [canNavigate, index, photos])

  const add = (sources: string[]) => {
    if (!sources.length) return
    const added = sources.map(src => ({ id: nextPhotoId.current++, src, alt: '' }))
    setSlide(null)
    setPhotos(current => [...current, ...added])
    setSelected(added[0].id)
  }
  const remove = () => {
    if (!photo) return
    setSlide(null)
    setPhotos(current => current.filter(item => item.id !== photo.id))
    setSelected((photos[index + 1] ?? photos[index - 1])?.id ?? null)
    if (photo.src.startsWith('blob:')) URL.revokeObjectURL(photo.src)
    fileInput.current?.focus()
  }

  return (
    <section id="velatorio" className={`relative scroll-mt-28 px-6 pt-[clamp(64px,8vw,120px)] sm:px-[6vw] ${editMode ? 'pb-44' : 'pb-[clamp(64px,8vw,120px)]'}`}>
      <SectionBackdrop src={background} />
      {editMode && <BgEditOverlay src={background} onSrc={onBackground} label="Cambiar fondo del velatorio" />}
      <div className="relative z-[2] mx-auto w-full max-w-5xl">
        <SectionTitle id="velatorio" title={title} onTitle={onTitle} editMode={editMode} />
        <div id="velatorio-frame" role="region" aria-roledescription={t('carrusel')} aria-label={t('Fotos del velatorio')}
          className="relative mx-auto aspect-[4/3] max-h-[min(34rem,60svh)] w-full overflow-hidden rounded-sm bg-[#211914] sm:aspect-[16/9]">
            {photo ? (
              <div key={photo.id} className={`absolute inset-0 ${slide?.forward === false ? '[--velatorio-slide:-100%]' : '[--velatorio-slide:100%]'}`}>
                {previous && <div key="outgoing" aria-hidden="true" className="absolute inset-0 overflow-hidden motion-safe:animate-[velatorio-out_650ms_ease-in-out_both] motion-reduce:hidden">
                  <VelatorioFramePhoto src={previous.src} alt="" fit={previousAdjustment.fit} />
                </div>}
                <div key="current" role="group" aria-roledescription={t('diapositiva')} aria-label={t('{n} de {total}', { n: index + 1, total: photos.length })}
                  onAnimationEnd={() => setSlide(null)}
                  className={`absolute inset-0 overflow-hidden bg-[#211914] ${previous ? 'motion-safe:animate-[velatorio-in_650ms_ease-in-out_both]' : ''}`}>
                  <VelatorioFramePhoto src={photo.src} alt={photo.alt.trim() || t('Foto {n} del velatorio', { n: index + 1 })} fit={adjustment.fit} />
                </div>
              </div>
            ) : (
              <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-5 text-center text-[#dedbd6]">
                <Ornament id="velatorio-placeholder" label="Velatorio · icono sin fotos" color="#dedbd6" opacity={100} shape="custom">
                  <svg viewBox="0 0 48 48" className="size-12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="6" y="9" width="36" height="30" rx="2" /><circle cx="31" cy="18" r="3" /><path d="m7 32 10-11 8 9 4-4 12 12" />
                  </svg>
                </Ornament>
                <p className="text-base">{editMode ? 'Agrega fotos para armar el muestrario.' : t('Próximamente, fotos de nuestro velatorio.')}</p>
              </div>
            )}
            {canNavigate && !editMode && <button type="button" aria-label={t('Reproducción automática de las fotos')} aria-pressed={!paused}
              onClick={() => setPaused(current => !current)}
              className="absolute inset-0 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-inset" />}
        </div>
        {editMode && <div className="mt-4 grid gap-4 rounded-sm border border-white/20 bg-[#15100d] p-4 sm:p-5">
          <div>
            <p className="text-base font-semibold text-white">Editar fotos del velatorio</p>
            <p className="mt-1 text-sm text-[#dedbd6]">Puedes agregar varias fotos. La rotación cada 6 segundos se activa al salir del modo edición.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid min-w-0 content-start gap-1 text-sm">Subir fotos
              <input ref={fileInput} type="file" multiple accept="image/*" className={`${blockControl} w-full min-w-0 py-2`}
                onChange={e => {
                  add(Array.from(e.currentTarget.files ?? []).filter(file => file.type.startsWith('image/')).map(file => URL.createObjectURL(file)))
                  e.currentTarget.value = ''
                }} />
            </label>
            <form className="min-w-0" onSubmit={e => {
              e.preventDefault()
              const src = blockUrl(url, 'image')
              if (!src) { setUrlError('Ingresa una URL de imagen válida.'); return }
              add([src]); setUrl(''); setUrlError('')
            }}>
              <label className="grid gap-1 text-sm">URL de la foto
                <input inputMode="url" value={url} onChange={e => { setUrl(e.target.value); setUrlError('') }}
                  aria-invalid={Boolean(urlError)} aria-describedby={urlError ? 'velatorio-url-error' : undefined}
                  placeholder="https://…" className={`${blockControl} w-full`} />
              </label>
              {urlError && <p id="velatorio-url-error" role="alert" className="mt-1 text-sm text-[#ffc5ba]">{urlError}</p>}
              <button type="submit" className={`mt-2 ${originalActionClass}`}>Agregar desde URL</button>
            </form>
          </div>
          {photo && <div className="grid items-start gap-3 border-t border-white/20 pt-4 sm:grid-cols-2">
            {canNavigate && <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="button" onClick={() => step(-1)} className={originalActionClass}>Foto anterior</button>
              <button type="button" onClick={() => step(1)} className={originalActionClass}>Foto siguiente</button>
            </div>}
            <label className="grid gap-1 text-sm">Descripción de la foto {index + 1}
              <input className={blockControl} value={photo.alt} onChange={e => {
                const alt = e.target.value
                setPhotos(current => current.map(item => item.id === photo.id ? { ...item, alt } : item))
              }} />
            </label>
            <div className="grid gap-2">
              <ImageFitControls key={photo.id} {...adjustment} label={`Ajustar foto ${index + 1}`} />
              <button type="button" className={`justify-self-start ${originalActionClass}`} onClick={remove}>Quitar esta foto</button>
            </div>
          </div>}
        </div>}
      </div>
    </section>
  )
}

function GalleryTile({ image, index, editMode, onOpen, onRemove }: {
  image: GalleryImage; index: number; editMode: boolean; onOpen: () => void; onRemove: () => void
}) {
  const t = useTranslation()
  const adjustment = useImageFit(`gallery-image-${image.id}`)
  return (
    <div className="min-w-0">
      <button type="button" aria-label={t('Ver foto {n} ampliada', { n: index + 1 })} onClick={onOpen}
        className="group relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden bg-[#211914] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white">
        <SiteImage src={image.src} alt="" className="absolute inset-0 h-full w-full object-cover" style={imageTransform(adjustment.fit, 50)} />
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25 text-2xl text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">＋</span>
      </button>
      {editMode && <div className="grid gap-1 p-2">
        <ImageFitControls {...adjustment} label={`Ajustar foto ${index + 1}`} />
        <button type="button" className={originalActionClass} aria-label={`Quitar foto ${index + 1}`} onClick={onRemove}>Quitar foto</button>
      </div>}
    </div>
  )
}

// ——— Gallery modal (half-screen right panel) ———
function GalleryModal({ title, index, copy, images, editMode, onAdd, onRemove, onClose }: {
  title: string; index: number; copy: Record<string, string>; images: GalleryImage[]; editMode: boolean
  onAdd: (src: string) => void; onRemove: (i: number) => void; onClose: () => void
}) {
  const t = useTranslation()
  const { designFor, moving } = useContext(TextDesignContext)
  const fileRef = useRef<HTMLInputElement>(null)
  const [showUrl, setShowUrl] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const [lightbox, setLightbox] = useState<number | null>(null)
  const galleryCloseRef = useRef<HTMLButtonElement>(null)
  const lightboxCloseRef = useRef<HTMLButtonElement>(null)
  const showingLightbox = lightbox !== null && Boolean(images[lightbox])
  useEffect(() => {
    const opener = document.activeElement
    galleryCloseRef.current?.focus({ preventScroll: true })
    return () => { if (opener instanceof HTMLElement) opener.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => {
    if (!showingLightbox) return
    const opener = document.activeElement
    lightboxCloseRef.current?.focus({ preventScroll: true })
    return () => { if (opener instanceof HTMLElement) opener.focus({ preventScroll: true }) }
  }, [showingLightbox])

  const bs: React.CSSProperties = {
    fontFamily: "'Crimson Text', serif", fontSize: '11px', letterSpacing: '0.12em',
    textTransform: 'uppercase', background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.3)', color: '#fff',
    padding: '7px 16px', cursor: 'pointer',
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={`catalog-gallery-title-${index}`} style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          if (showingLightbox) setLightbox(null)
          else onClose()
        }
        if (event.key !== 'Tab') return
        const container = showingLightbox ? lightboxCloseRef.current?.parentElement : event.currentTarget
        const targets = Array.from(container?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), summary, [tabindex="0"]') ?? [])
          .filter(element => element.getClientRects().length > 0 && element.tabIndex >= 0)
        const first = targets[0]
        const last = targets.at(-1)
        if (event.shiftKey && document.activeElement === first && last) { event.preventDefault(); last.focus() }
        if (!event.shiftKey && document.activeElement === last && first) { event.preventDefault(); first.focus() }
      }}>
      {/* Backdrop */}
      <div style={{ flex: 1, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }} onClick={onClose} />

      {/* Panel — right half */}
      <div data-text-boundary style={{ position: 'relative', width: '52vw', maxWidth: '860px', minWidth: 'min(100vw, 320px)', height: '100%', background: '#0d0b08', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Ornament id={`catalog-${index}-gallery-divider`} vertical opacity={10} label={`${title} · línea vertical de la galería`}
          className="absolute inset-y-0 left-0 z-10 w-px" />
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center gap-y-2 border-b border-white/10 p-4 sm:px-9 sm:py-7">
          <div className="min-w-0 flex-1 break-words">
            <p data-text-target="catalog-label" tabIndex={moving ? 0 : undefined} style={{ fontFamily: "'Crimson Text', serif", fontSize: '14px', letterSpacing: '0.24em', textTransform: 'uppercase', color: '#dedbd6', marginBottom: '6px', ...designFor('catalog-label') }}>{t(copy['catalog-label'])}<TextMoveHandle id="catalog-label" /></p>
            <h2 id={`catalog-gallery-title-${index}`} data-text-target={`catalog-${index}-name`} tabIndex={moving ? 0 : undefined} style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(22px,2.5vw,32px)', fontWeight: 500, fontStyle: 'italic', color: '#fff', ...designFor(`catalog-${index}-name`) }}>{t(title)}<TextMoveHandle id={`catalog-${index}-name`} /></h2>
          </div>
          <div style={{ flex: 1 }} />
          {editMode && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginRight: '16px' }}>
              <button onClick={() => fileRef.current?.click()} style={bs}>📷 Agregar foto</button>
              {showUrl ? (
                <div style={{ display: 'flex', gap: '4px' }}>
                  <input autoFocus value={urlDraft} onChange={e => setUrlDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && urlDraft.trim()) { onAdd(urlDraft.trim()); setShowUrl(false); setUrlDraft('') } }}
                    placeholder="https://..."
                    style={{ fontSize: '11px', padding: '5px 10px', width: '220px', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', outline: 'none' }} />
                  <button onClick={() => { if (urlDraft.trim()) { onAdd(urlDraft.trim()); setShowUrl(false); setUrlDraft('') } }} style={{ ...bs, padding: '5px 10px' }}>✓</button>
                  <button onClick={() => { setShowUrl(false); setUrlDraft('') }} style={{ ...bs, padding: '5px 10px' }}>✕</button>
                </div>
              ) : (
                <button onClick={() => setShowUrl(true)} style={bs}>🔗 URL</button>
              )}
              <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }}
                onChange={e => { Array.from(e.target.files ?? []).forEach(f => onAdd(URL.createObjectURL(f))); e.target.value = '' }} />
            </div>
          )}
          <button type="button" ref={galleryCloseRef} onClick={onClose} aria-label={t('Cerrar galería')} className="grid size-11 shrink-0 place-items-center rounded-sm border border-white/30 text-lg text-white focus-visible:outline-2 focus-visible:outline-white">✕</button>
        </div>

        {/* Grid */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '28px 36px' }}>
          {images.length === 0 ? (
            <div style={{ textAlign: 'center', paddingTop: '80px' }}>
              <Ornament id={`catalog-${index}-gallery-cross`} label={`${title} · cruz de galería vacía`} opacity={20} shape="cross" className="relative mx-auto mb-6 h-[52px] w-10" />
              <p data-text-target="gallery-empty" tabIndex={moving ? 0 : undefined} className="break-words" style={{ fontFamily: "'Playfair Display', serif", fontSize: '18px', fontStyle: 'italic', color: '#dedbd6', marginBottom: '8px', ...designFor('gallery-empty') }}>{t(copy['gallery-empty'])}<TextMoveHandle id="gallery-empty" /></p>
              <p data-text-target="gallery-help" tabIndex={moving ? 0 : undefined} className="break-words" style={{ fontFamily: "'Crimson Text', serif", fontSize: '14px', color: '#dedbd6', ...designFor('gallery-help') }}>{editMode && copy['gallery-help'] === SITE_COPY['gallery-help'] ? 'Usa los botones de arriba para agregar fotos al catálogo.' : t(copy['gallery-help'])}<TextMoveHandle id="gallery-help" /></p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-1">
              {images.map((image, ii) => <GalleryTile key={image.id} image={image} index={ii} editMode={editMode}
                onOpen={() => setLightbox(ii)} onRemove={() => onRemove(ii)} />)}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox — rendered via portal so it escapes fixed stacking context */}
      {lightbox !== null && images[lightbox] && createPortal(
        <div role="dialog" aria-modal="true" aria-label={t('Foto ampliada: {title}', { title: t(title) })} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setLightbox(null)}>
          <SiteImage src={images[lightbox].src} alt={t('Foto {n} de {title}', { n: lightbox + 1, title: t(title) })} style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain', display: 'block', boxShadow: '0 8px 60px rgba(0,0,0,0.8)' }}
            onClick={e => e.stopPropagation()} />
          <button type="button" ref={lightboxCloseRef} onClick={() => setLightbox(null)} aria-label={t('Cerrar foto ampliada')}
            className="absolute top-5 right-6 grid size-11 place-items-center rounded-sm border border-white/40 bg-black/80 text-xl text-white focus-visible:outline-2 focus-visible:outline-white">✕</button>
          {lightbox! > 0 && (
            <button type="button" aria-label={t('Foto anterior')} onClick={e => { e.stopPropagation(); setLightbox(lightbox! - 1) }}
              style={{ position: 'absolute', left: '20px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.25)', color: '#fff', fontSize: '28px', width: '52px', height: '52px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
          )}
          {lightbox! < images.length - 1 && (
            <button type="button" aria-label={t('Foto siguiente')} onClick={e => { e.stopPropagation(); setLightbox(lightbox! + 1) }}
              style={{ position: 'absolute', right: '20px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.25)', color: '#fff', fontSize: '28px', width: '52px', height: '52px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
          )}
          <p style={{ position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)', fontFamily: "'Crimson Text', serif", fontSize: '12px', letterSpacing: '0.2em', color: 'rgba(255,255,255,0.35)', marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 }}>{lightbox! + 1} / {images.length}</p>
        </div>,
        document.body
      )}
    </div>
  )
}

// ——— Catalog card ———
function CatalogCard({ item, index, action, editMode, onName, onDesc, onImg, onOpen }: {
  item: CatItem; index: number; action: string
  editMode: boolean; onName: (v: string) => void; onDesc: (v: string) => void; onImg: (v: string) => void
  onOpen: () => void
}) {
  const t = useTranslation()
  const { designFor, moving, isRemoved } = useContext(TextDesignContext)
  const adjustment = useImageFit(`catalog-image-${index}`)
  const [failedImage, setFailedImage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [showUrl, setShowUrl] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const hasImage = Boolean(item.img && item.img !== failedImage)
  const bs: React.CSSProperties = {
    fontFamily: "'Crimson Text', serif", fontSize: '14px', letterSpacing: '0.08em',
    textTransform: 'uppercase', background: 'rgba(0,0,0,0.7)',
    border: '1px solid rgba(255,255,255,0.45)', color: '#fff',
    padding: '5px 12px', cursor: 'pointer',
  }
  if (isRemoved(`block-catalog-${index}`)) return null
  return (
    <article data-text-boundary className={`group flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#82704f] bg-[#17130f] ${item.wide ? 'sm:col-span-2' : ''}`}>
      <div className={`relative isolate flex flex-1 flex-col justify-end overflow-hidden ${item.wide ? 'min-h-72 sm:min-h-56' : 'min-h-[23rem] xl:min-h-[25rem]'}`}>
        {hasImage ? <img src={item.img} alt="" onError={() => setFailedImage(item.img)}
          className="pointer-events-none absolute inset-0 size-full object-cover"
          style={imageTransform(adjustment.fit, item.wide ? 53 : 42)} />
          : item.img && <p className="absolute inset-x-0 top-16 text-center text-sm text-[#f6eee2]">{t('Imagen no disponible')}</p>}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#16120f_0%,#16120f_10%,#16120fed_20%,#16120f90_37%,transparent_71%)] ${item.wide ? 'sm:bg-[linear-gradient(0deg,#16120f_1%,#16120fb5_25%,transparent_60%),linear-gradient(90deg,#16120f_3%,#16120fe8_22%,#16120f30_65%,transparent_80%)]' : ''}`} />
        {item.badge && <span className="absolute top-4 left-4 rounded-full border border-[#b39a6a]/65 bg-[#33271a]/95 px-2.5 py-1 font-sans text-xs text-[#f5e9d5]">{t(item.badge)}</span>}
        <div className={`z-10 mt-32 grid gap-1 bg-[#16120f]/80 px-4 pt-2 pb-1 ${item.wide ? 'sm:mt-20 sm:bg-transparent sm:[text-shadow:0_1px_5px_#16120f]' : ''}`}>
          <ET id={`catalog-${index}-name`} as="h4" value={item.name} onChange={onName} editMode={editMode}
            style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(1.125rem,1.6vw,1.5rem)', fontWeight: 500, lineHeight: 1.3, color: '#fff8ef' }} />
          <div className={item.wide ? 'max-w-md rounded bg-[#16120f]/70 sm:p-1 sm:-ml-1' : undefined}>
            <ET id={`catalog-${index}-desc`} as="p" value={item.desc} onChange={onDesc} editMode={editMode} multiline
              style={{ fontFamily: 'system-ui, sans-serif', fontSize: '14px', lineHeight: 1.5, color: '#eee2d2' }} />
          </div>
          <div className={`flex flex-wrap items-center gap-x-3 ${item.wide ? 'sm:justify-between' : ''}`}>
            {item.tags?.length ? <ul className="flex flex-wrap gap-1.5 py-1">{item.tags.map((tag, i) => (
              <li key={tag} className="flex items-center gap-1.5 rounded-full border border-[#a38b63]/55 bg-[#30251c] px-2 py-0.5 font-sans text-xs text-[#f3e5d1]">
                {!item.wide && <span aria-hidden="true" className={`size-2 rounded-full ${['bg-[#bd9c71]', 'bg-[#ac7954]', 'bg-[#e0c4a5]'][i % 3]}`} />}{t(tag)}
              </li>
            ))}</ul> : null}
            <button type="button" aria-label={`${t(action)}: ${t(item.name)}`} aria-haspopup="dialog" onClick={onOpen}
              className={`flex min-h-11 items-center gap-2 rounded-sm font-sans text-sm font-medium text-[#ecd1a5] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ecd1a5] ${editMode ? '' : 'after:absolute after:inset-0 after:cursor-pointer'} ${item.wide ? 'sm:ml-auto sm:rounded-md sm:bg-[#16120f]/85 sm:px-2' : 'w-full text-left'}`}>
              <span data-text-target="catalog-action" tabIndex={moving ? 0 : undefined} className="wrap-anywhere" style={designFor('catalog-action')}>{t(action)}<TextMoveHandle id="catalog-action" /></span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
      {editMode && (
        <div className="relative flex flex-wrap items-center gap-1 border-t border-[#82704f]/65 bg-[#201914] p-4">
          <button onClick={e => { e.stopPropagation(); fileRef.current?.click() }} className="min-h-11 focus-visible:outline-2 focus-visible:outline-[#8a623d]" style={{ ...bs, fontSize: '14px' }}>{item.img ? 'Cambiar foto' : 'Añadir foto'}</button>
          {item.img && <button type="button" onClick={() => onImg('')} className="min-h-11 focus-visible:outline-2 focus-visible:outline-[#8a623d]" style={{ ...bs, fontSize: '14px' }}>Quitar foto</button>}
          {hasImage && <div className="w-full max-w-xs"><ImageFitControls {...adjustment} label="Ajustar foto de la tarjeta" /></div>}
          {item.img && !hasImage && <p className="w-full text-sm text-[#eee2d2]">No se pudo cargar la foto.</p>}
          <RemoveOriginal id={`block-catalog-${index}`} label={`categoría ${item.name}`}>Eliminar categoría</RemoveOriginal>
          {showUrl ? (
            <div className="flex min-w-0 basis-full gap-1">
              <input autoFocus aria-label="URL de la foto" value={urlDraft} onChange={e => setUrlDraft(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { onImg(urlDraft.trim()); setShowUrl(false); setUrlDraft('') } }}
                placeholder="https://..."
                className="min-h-11 min-w-0 flex-1 bg-neutral-900 px-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-[#8a623d]" />
              <button aria-label="Aplicar URL" className="min-h-11 min-w-11 focus-visible:outline-2 focus-visible:outline-[#8a623d]" onClick={() => { onImg(urlDraft.trim()); setShowUrl(false); setUrlDraft('') }} style={{ ...bs, padding: '4px 8px' }}>✓</button>
              <button aria-label="Cancelar URL" className="min-h-11 min-w-11 focus-visible:outline-2 focus-visible:outline-[#8a623d]" onClick={() => { setShowUrl(false); setUrlDraft('') }} style={{ ...bs, padding: '4px 8px' }}>✕</button>
            </div>
          ) : (
            <button onClick={() => setShowUrl(true)} className="min-h-11 focus-visible:outline-2 focus-visible:outline-[#8a623d]" style={{ ...bs, fontSize: '14px' }}>Pegar URL</button>
          )}
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) { onImg(URL.createObjectURL(f)); e.target.value = '' } }} />
        </div>
      )}
    </article>
  )
}

export default function App() {
  const [language, setLanguage] = useState<Language>('es')
  const t = (text: string) => translate(language, text)
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  const [ornamentDesigns, setOrnamentDesigns] = useState<Record<string, Partial<OrnamentStyle>>>({})
  const [selectedOrnament, setSelectedOrnament] = useState<OrnamentEntry | null>(null)
  const [ornamentPanelSide, setOrnamentPanelSide] = useState({ nearBottom: false, nearRight: false })
  const [textPanelOpen, setTextPanelOpen] = useState(false)
  const [movingTexts, setMovingTexts] = useState(false)
  const [centerGuide, setCenterGuide] = useState<CenterGuide | null>(null)
  const moveToggleRef = useRef<HTMLButtonElement>(null)
  const textDrag = useRef<TextDrag | null>(null)
  const [selectedText, setSelectedText] = useState('hero-title')
  const [textDesigns, setTextDesigns] = useState<Record<string, TextDesign>>({})
  const [removedOriginals, setRemovedOriginals] = useState<Record<string, string>>({})
  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const recoveryButton = useRef<HTMLButtonElement>(null)
  const duplicateFocus = useRef<number | null>(null)
  const [siteCopy, setSiteCopy] = useState(SITE_COPY)
  const designFor = (id: string) => textDesignCss(textDesigns[id], id.startsWith('nav-'))
  const isHidden = (id: string) => Boolean(textDesigns[id]?.hidden)
  const isRemoved = (id: string) => id in removedOriginals
  const removeOriginal = (id: string, label: string) => {
    setRemovedOriginals(current => ({ ...current, [id]: label }))
    recoveryButton.current?.focus({ preventScroll: true })
  }
  const restoreOriginal = (id: string) => {
    setRemovedOriginals(current => { const next = { ...current }; delete next[id]; return next })
    recoveryButton.current?.focus({ preventScroll: true })
  }
  const [aboutSections, setAboutSections] = useState<Record<AboutId, AboutContent>>(() => ({
    acerca: initialAbout(),
    'acerca-final': initialAbout(),
  }))
  const setAbout = (id: AboutId, update: (current: AboutContent) => AboutContent) =>
    setAboutSections(current => ({ ...current, [id]: update(current[id]) }))
  const [contentBlocks, setContentBlocks] = useState<Partial<Record<PageSectionId, ContentBlock[]>>>({})
  const blockCounter = useRef(0)
  const addBlock = (section: PageSectionId, kind: BlockKind, initialText?: string) => {
    const id = ++blockCounter.current
    const text = initialText ?? (kind === 'text' ? 'Escribe aquí tu texto' : kind === 'link' ? 'Nuevo enlace' : '')
    setContentBlocks(current => ({ ...current, [section]: [...(current[section] ?? []), { id, kind, text, url: '', alt: '' }] }))
    if (kind !== 'image') setSelectedText(`extra-${id}`)
    return id
  }
  const duplicateText = (section: PageSectionId, id: string, value: string) => {
    const copyId = addBlock(section, 'text', value)
    duplicateFocus.current = copyId
    const original = textDesigns[id]
    if (original) setTextDesigns(current => ({
      ...current, [`extra-${copyId}`]: { ...original, hidden: false, x: undefined, y: undefined },
    }))
  }
  useEffect(() => {
    const id = duplicateFocus.current
    if (id === null) return
    document.querySelector<HTMLElement>(`[data-block="${id}"] textarea`)?.focus()
    duplicateFocus.current = null
  }, [contentBlocks])
  const updateBlock = (section: PageSectionId, id: number, patch: Partial<ContentBlock>) =>
    setContentBlocks(current => ({ ...current, [section]: (current[section] ?? []).map(block => block.id === id ? { ...block, ...patch } : block) }))
  const removeBlock = (section: PageSectionId, id: number) => {
    setContentBlocks(current => ({ ...current, [section]: (current[section] ?? []).filter(block => block.id !== id) }))
    setSelectedText(current => current === `extra-${id}` ? 'hero-title' : current)
    setTextDesigns(current => { const next = { ...current }; delete next[`extra-${id}`]; return next })
  }
  const [active, setActive] = useState('inicio')
  const [menuOpen, setMenuOpen] = useState(false)
  const [showPwModal, setShowPwModal] = useState(false)
  const [pwInput, setPwInput] = useState('')
  const [pwError, setPwError] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const accessDialog = useRef<HTMLDialogElement>(null)
  const accessInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const dialog = accessDialog.current
    if (!dialog) return
    if (showPwModal && !dialog.open) {
      dialog.showModal()
      accessInput.current?.focus()
    } else if (!showPwModal && dialog.open) {
      dialog.close()
    }
  }, [showPwModal])
  const dismissAccess = () => {
    setShowPwModal(false)
    setPwInput('')
    setPwError(false)
  }

  // Images
  const [imageFits, setImageFits] = useState<Record<string, ImageFit>>({})
  const [bgUrl, setBgUrl] = useState('')
  const [serviciosBgUrl, setServiciosBgUrl] = useState('')
  const [catalogBgUrl, setCatalogBgUrl] = useState('')
  const [velatorioBgUrl, setVelatorioBgUrl] = useState('')
  const [equipoBgUrl, setEquipoBgUrl] = useState('')
  const [conveniosBgUrl, setConveniosBgUrl] = useState('')
  const [contactoBgUrl, setContactoBgUrl] = useState('')
  const [logoSrc, setLogoSrc] = useState<string>(logoImg)
  const [footerLogoSize, setFooterLogoSize] = useState(100)
  const [footerLogoOffset, setFooterLogoOffset] = useState(0)
  const [footerLogoX, setFooterLogoX] = useState(0)
  const [navLogoSrc, setNavLogoSrc] = useState(navLogoImg)
  const [navLogoPosition, setNavLogoPosition] = useState(40)
  const [mobileLogoPosition, setMobileLogoPosition] = useState(90)
  const [navLinksPosition, setNavLinksPosition] = useState(45)
  const [positionEditor, setPositionEditor] = useState<'logo' | 'links' | 'contact' | null>(null)
  const [navLogoSize, setNavLogoSize] = useState(100)
  const [navLogoY, setNavLogoY] = useState(0)
  const navLogoWidth = `calc(var(--logo-base-width) * ${navLogoSize / 100})`
  const logoAfterLinks = navLogoPosition > 50
  const logoGapBefore = logoAfterLinks ? (navLogoPosition - 50) / 50 * (100 - navLinksPosition) : navLogoPosition / 50 * navLinksPosition
  const logoGapAfter = (logoAfterLinks ? 100 - navLinksPosition : navLinksPosition) - logoGapBefore
  const editingLinksPosition = positionEditor === 'links'
  const logoRef = useRef<HTMLInputElement>(null)

  // Hero texts
  const [heroTagline, setHeroTagline] = useState('Funeraria')
  const [heroH1, setHeroH1] = useState('Acompañamos tu dolor')
  const [heroH2, setHeroH2] = useState('con dignidad y amor')
  const [heroBody, setHeroBody] = useState('Desde 2001, acompañando a familias de Punta Arenas\ny la Región de Magallanes con respeto y dedicación.')

  // Hero buttons
  const [btn1Label, setBtn1Label] = useState('Nuestros Servicios')
  const [btn1Url, setBtn1Url] = useState('')
  const [btn2Label, setBtn2Label] = useState('Contáctenos')
  const [btn2Url, setBtn2Url] = useState('')

  // Section titles & labels
  const [serviciosSectionTitle, setServiciosSectionTitle] = useState('Cada despedida,')
  const [servicePhotos, setServicePhotos] = useState(SERVICE_PHOTOS)
  const [servicePreview, setServicePreview] = useState<ServicePhotoId>('ceremonies-title')
  useEffect(() => {
    for (const [id, { src }] of Object.entries(SERVICE_PHOTOS)) {
      if (id !== 'general') new Image().src = src
    }
  }, [])
  const [equipoSectionLabel, setEquipoSectionLabel] = useState('Quiénes somos')
  const [equipoSectionTitle, setEquipoSectionTitle] = useState('Nuestro Equipo')
  const [conveniosSectionLabel, setConveniosSectionLabel] = useState('Alianzas institucionales · Funeraria Jesús Nazareno')
  const [conveniosSectionTitle, setConveniosSectionTitle] = useState('Convenios que')
  const [contactoSectionLabel, setContactoSectionLabel] = useState('Estamos para usted · Atención permanente')
  const [contactoSectionTitle, setContactoSectionTitle] = useState('Dónde encontrarnos y cómo contactarnos')

  // Servicios
  const [svcLocalTitle, setSvcLocalTitle] = useState('Transporte funerario')
  const [svcLocalBody, setSvcLocalBody] = useState(
    'Funeraria Jesús Nazareno ofrece servicios funerarios integrales dentro de la ciudad de Punta Arenas, con cobertura en todos los cementerios y parques de la comuna. Asimismo, extendemos nuestra atención a toda la Región de Magallanes, cubriendo comunas como Puerto Natales, Porvenir, Puerto Williams y localidades rurales de la zona.'
  )
  const [svcBullets, setSvcBullets] = useState(['Puerto Natales', 'Porvenir', 'Puerto Williams', 'Localidades rurales de la zona'])
  const [svcNacTitle, setSvcNacTitle] = useState('Traslados y repatriación')
  const [svcNacBody, setSvcNacBody] = useState(
    'Sabemos que este es un momento difícil para la familia, por lo que nos hacemos cargo de todo el proceso de envío de restos a cualquier punto de Chile o el extranjero. Nos encargamos de toda la tramitación legal y logística correspondiente, aliviando a los seres queridos de estos complejos trámites.'
  )
  const [svcQuote, setSvcQuote] = useState('"Nos hacemos cargo de toda la tramitación legal y logística, aliviando a los seres queridos de estos complejos trámites."')

  // Catálogo
  const [catalog, setCatalog] = useState(INITIAL_CATALOG)
  const updateCatalog = (i: number, patch: Partial<CatItem>) =>
    setCatalog(prev => prev.map((c, idx) => idx === i ? { ...c, ...patch } : c))
  const [galleries, setGalleries] = useState<GalleryImage[][]>(() => INITIAL_CATALOG.map(({ img }, index) => [{ id: -(index + 1), src: img }]))
  const nextGalleryImage = useRef(0)
  const [openGallery, setOpenGallery] = useState<number | null>(null)
  const addGalleryImg = (gi: number, src: string) => {
    const image = { id: nextGalleryImage.current++, src }
    setGalleries(prev => prev.map((g, idx) => idx === gi ? [...g, image] : g))
  }
  const removeGalleryImg = (gi: number, ii: number) =>
    setGalleries(prev => prev.map((g, idx) => idx === gi ? g.filter((_, i) => i !== ii) : g))

  // Team
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([
    { name: 'Jesús Nazareno', role: 'Fundador y Director General', img: '' },
    { name: 'María González', role: 'Directora de Servicios', img: '' },
    { name: 'Carlos Muñoz', role: 'Coordinador de Traslados', img: '' },
    { name: 'Ana Soto', role: 'Atención a Familias', img: '' },
  ])
  const updateTeam = (i: number, patch: Partial<TeamMember>) =>
    setTeamMembers(prev => prev.map((m, idx) => idx === i ? { ...m, ...patch } : m))

  // Floating logo
  const [floatImg, setFloatImg] = useState<FloatingImg | null>(null)

  // Convenios
  const [conveniosIntro, setConveniosIntro] = useState('Le orientamos en la gestión de cuotas mortuorias, asignaciones y coberturas con instituciones previsionales y de seguridad social, para aliviar la carga administrativa de su familia.')
  const [convenios, setConvenios] = useState<Convenio[]>([
    { name: 'INP (IPS) · Instituto de Previsión Social', category: 'Previsión social', desc: 'Orientación sobre asignación por muerte y cuota mortuoria para personas afiliadas o beneficiarias.' },
    { name: 'Todas las AFP del país', category: 'Fondos de pensión', desc: 'Apoyo en la tramitación de la cuota mortuoria ante la AFP correspondiente.' },
    { name: 'Compañías de seguros', category: 'Seguros de vida', desc: 'Orientación para revisar pólizas de vida, seguros de sepelio y convenios colectivos.' },
    { name: 'DIPRECA', category: 'Carabineros y orden', desc: 'Apoyo para consultar beneficios funerarios de la Dirección de Previsión de Carabineros.' },
    { name: 'CAPREDENA · Caja de Previsión de la Defensa Nacional', category: 'Fuerzas Armadas', desc: 'Orientación sobre la asignación de sepelio para personas afiliadas y beneficiarias.' },
  ])
  const updateConvenio = (i: number, field: keyof Convenio, val: string) =>
    setConvenios(prev => prev.map((c, idx) => idx === i ? { ...c, [field]: val } : c))

  // Contacto
  const [address, setAddress] = useState('Martínez de Aldunate #1615')
  const [phone, setPhone] = useState('(61) 2268976')
  const [whatsapp, setWhatsapp] = useState('')
  const coveragePhone = contactNumber(phone)
  const coverageHref = coveragePhone
    ? `tel:${phone.trim().startsWith('+') || phone.replace(/\D/g, '').length >= 9 ? '+' : ''}${coveragePhone}`
    : '#contacto'
  const [contactPosition, setContactPosition] = useState<ContactPosition>(DEFAULT_CONTACT_POSITION)
  const [city, setCity] = useState('Punta Arenas - Chile')
  const [mapsLabel, setMapsLabel] = useState('Ver ruta en Google Maps')
  const [mapsUrl, setMapsUrl] = useState('https://www.google.com/maps/place/Funeraria+Jes%C3%BAs+Nazareno+Punta+Arenas/@-53.1605711,-70.9326809,20.64z/data=!4m12!1m5!3m4!2zNTPCsDA5JzM3LjgiUyA3MMKwNTUnNTguMCJX!8m2!3d-53.1604921!4d-70.9327822!3m5!1s0xbdb2635fd7519707:0x11acebc1c0daaf6b!8m2!3d-53.1605278!4d-70.9327005!16s%2Fg%2F11b7qcd7lk?entry=ttu&g_ep=EgoyMDI2MTIxNC4wIKXMDSoASAFQAw%3D%3D')
  const [mapsEmbedUrl, setMapsEmbedUrl] = useState('https://www.google.com/maps/embed?pb=!4v1767225600000!6m8!1m7!1sEVckeH9DraOZVeGiDqbp0g!2m2!1d-53.1604273!2d-70.9329929!3f125.65!4f0.2!5f0.7820865974627469')

  // Footer
  const [footerOverride, setFooterText] = useState<string | null>(null)
  const footerText = footerOverride ?? `© 2026 Funeraria Jesús Nazareno · ${editMode ? 'Atención 24 horas' : t('Atención 24 horas')}${phone.trim() ? ` · ${phone.trim()}` : ''}`

  const scrollTo = (id: string) => {
    setActive(id)
    setMenuOpen(false)
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    if (id === 'velatorio') {
      // Measure after the mobile menu collapses so only the fixed header is excluded.
      window.requestAnimationFrame(() => {
        const frame = document.getElementById('velatorio-frame')?.getBoundingClientRect()
        if (!frame) return
        const header = document.getElementById('site-header')?.getBoundingClientRect().bottom ?? 0
        const available = Math.max(0, window.innerHeight - header)
        const gap = Math.max(8, (available - frame.height) / 2)
        window.scrollTo({ top: window.scrollY + frame.top - header - gap, behavior })
      })
      return
    }
    document.getElementById(id)?.scrollIntoView({ behavior })
  }

  useEffect(() => {
    const handleScroll = () => {
      const frame = document.getElementById('velatorio-frame')?.getBoundingClientRect()
      const header = document.getElementById('site-header')?.getBoundingClientRect().bottom ?? 0
      const midpoint = (header + window.innerHeight) / 2
      if (frame && frame.top <= midpoint && midpoint <= frame.bottom) { setActive('velatorio'); return }
      const sections = NAV_LINKS.map(n => document.getElementById(n.id))
      const scrollY = window.scrollY + 120
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = sections[i]
        if (el && el.offsetTop <= scrollY) { setActive(NAV_LINKS[i].id); break }
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handlePw = () => {
    if (pwInput === 'funeraria123') { setEditMode(true); setShowPwModal(false); setPwInput(''); setPwError(false) }
    else setPwError(true)
  }

  const setTextPosition = (id: string, x: number, y: number) => setTextDesigns(current => ({
    ...current,
    [id]: {
      ...current[id],
      x: limit(Math.round(x), -textMoveLimit, textMoveLimit),
      y: limit(Math.round(y), -textMoveLimit, textMoveLimit),
    },
  }))

  const startTextDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!editMode || !movingTexts || !e.isPrimary || e.button !== 0) return
    const target = (e.target as Element).closest('[data-text-handle]')?.closest<HTMLElement>('[data-text-target]')
    const id = target?.dataset.textTarget
    if (!target || !id) return
    e.preventDefault()
    e.stopPropagation()
    target.focus({ preventScroll: true })
    setSelectedText(id)
    textDrag.current = {
      id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, scrollY: window.scrollY,
      x: textDesigns[id]?.x ?? 0, y: textDesigns[id]?.y ?? 0,
      scaleX: Math.min(1, window.innerWidth / 1000), scaleY: Math.min(1, window.innerHeight / 720),
      moved: false,
      travel: getTextTravel(target),
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const moveTextDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = textDrag.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const pointerX = e.clientX - drag.startX
    const pointerY = e.clientY - drag.startY + window.scrollY - drag.scrollY
    if (!drag.moved && Math.hypot(pointerX, pointerY) < 2) return
    drag.moved = true
    const { centerOffset, left, right, scope } = drag.travel
    const isNearCenter = centerOffset >= left && centerOffset <= right && Math.abs(pointerX - centerOffset) <= centerSnapDistance
    const dx = isNearCenter ? centerOffset : limit(pointerX, left, right)
    const dy = limit(pointerY, drag.travel.top, drag.travel.bottom)
    if (isNearCenter) {
      const bounds = scope.getBoundingClientRect()
      setCenterGuide({ x: (bounds.left + bounds.right) / 2, top: Math.max(0, bounds.top), bottom: Math.min(window.innerHeight, bounds.bottom) })
    } else {
      setCenterGuide(null)
    }
    setTextPosition(drag.id, drag.x + dx / drag.scaleX, drag.y + dy / drag.scaleY)
  }

  const stopTextDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (textDrag.current?.pointerId !== e.pointerId) return
    textDrag.current = null
    setCenterGuide(null)
  }

  const styleTargets = [
    { label: 'Menú', items: NAV_LINKS.map(({ id, label }) => ({ id: `nav-${id}`, label })) },
    { label: 'Inicio', items: textOptions([['hero-title', 'Título principal'], ['hero-subtitle', 'Segunda línea del título'], ['hero-body', 'Descripción'], ['hero-tagline', 'Etiqueta (solo edición)']]) },
    { label: 'Servicios', items: [
      ...textOptions([['servicios-title', 'Título de Servicios'], ['local-title', 'Título de cobertura local'], ['local-body', 'Descripción de cobertura local'], ['transfer-title', 'Título de traslados'], ['transfer-body', 'Descripción de traslados'], ['transfer-quote', 'Cita de traslados']]),
      ...textOptions([['services-kicker', 'Etiqueta de Servicios'], ['services-emphasis', 'Segunda línea del título'], ['services-intro', 'Introducción'], ['services-photo-caption', 'Texto de la imagen en arco']]),
      ...(['ceremonies', 'service-velatorio', 'paperwork'] as const).filter(id => !isRemoved(`block-${id}`)).flatMap(id =>
        textOptions([[`${id}-title`, `${siteCopy[`${id}-title`]} · título`], [`${id}-body`, `${siteCopy[`${id}-title`]} · descripción`]])),
      ...svcBullets.map((_, i) => ({ id: `coverage-${i}`, label: `Localidad ${i + 1}` })),
    ] },
    { label: 'Catálogo', items: [
      ...textOptions([['catalog-label', 'Etiqueta de Catálogo'], ['catalog-title', 'Título de Catálogo'], ['catalog-emphasis', 'Segunda línea del título'], ['catalog-intro', 'Introducción'], ['catalog-action', 'Texto «Ver catálogo»'], ['gallery-empty', 'Título de galería vacía'], ['gallery-help', 'Mensaje de galería vacía']]),
      ...catalog.flatMap(({ name }, i) => textOptions([[`catalog-${i}-name`, `${name || `Categoría ${i + 1}`} · nombre`], [`catalog-${i}-desc`, `${name || `Categoría ${i + 1}`} · descripción`]])),
    ] },
    { label: 'Velatorio', items: textOptions([['velatorio-title', 'Título de Velatorio']]) },
    { label: 'Convenios', items: [
      ...textOptions([['convenios-title', 'Título de Convenios'], ['convenios-emphasis', 'Segunda línea del título'], ['convenios-label', 'Etiqueta de Convenios'], ['convenios-intro', 'Introducción'], ['convenios-help-kicker', 'Etiqueta de orientación'], ['convenios-help-title', 'Título de orientación'], ['convenios-help-body', 'Descripción de orientación'], ['convenios-note', 'Nota sobre cobertura']]),
      ...convenios.flatMap(({ name }, i) => textOptions([[`convenio-${i}-category`, `${name || `Convenio ${i + 1}`} · categoría`], [`convenio-${i}-name`, `${name || `Convenio ${i + 1}`} · nombre`], [`convenio-${i}-desc`, `${name || `Convenio ${i + 1}`} · descripción`]])),
    ] },
    { label: 'Contacto', items: textOptions([['contacto-title', 'Título de Contacto'], ['contacto-label', 'Etiqueta de Contacto'], ['contact-intro', 'Introducción'], ['contact-address-label', 'Rótulo de dirección'], ['contact-address', 'Dirección'], ['contact-city', 'Ciudad'], ['contact-phone-label', 'Rótulo de teléfono'], ['contact-phone', 'Teléfono'], ['contact-hours', 'Horario'], ['contact-phone-note', 'Detalle de asistencia'], ['contact-whatsapp-note', 'Detalle de WhatsApp'], ['contact-coverage-note', 'Cobertura'], ['contact-map', 'Enlace del mapa']]) },
    { label: 'Equipo', items: [
      ...textOptions([['equipo-title', 'Título de Equipo'], ['equipo-label', 'Etiqueta de Equipo']]),
      ...teamMembers.flatMap(({ name }, i) => textOptions([[`team-${i}-name`, `${name || `Integrante ${i + 1}`} · nombre`], [`team-${i}-role`, `${name || `Integrante ${i + 1}`} · cargo`]])),
    ] },
    ...(['acerca', 'acerca-final'] as const).map(id => ({
      label: id === 'acerca' ? 'Acerca de Nosotros · original' : 'Acerca de Nosotros · copia final',
      items: [
        ...textOptions([[`${id}-title`, 'Título de Acerca de Nosotros'], [`${id}-label`, 'Etiqueta de historia'], [`${id}-first`, 'Primer párrafo'], [`${id}-second`, 'Segundo párrafo']]),
        ...aboutSections[id].stats.flatMap((_, i) => textOptions([[`${id}-stat-${i}-value`, `Estadística ${i + 1} · cifra`], [`${id}-stat-${i}-label`, `Estadística ${i + 1} · etiqueta`]])),
      ],
    })),
    { label: 'Pie de página', items: textOptions([['footer-text', 'Texto del pie de página']]) },
    ...PAGE_SECTIONS.map(({ id, label }) => ({
      label: `Bloques de ${label}`,
      items: (contentBlocks[id] ?? []).filter(block => block.kind !== 'image').map(block => ({
        id: `extra-${block.id}`, label: `${BLOCK_LABELS[block.kind]} · ${block.text.trim().slice(0, 48) || 'Sin título'}`,
      })),
    })).filter(group => group.items.length),
  ].map(group => ({
    ...group,
    items: group.items.filter(({ id }) => {
      const owner = id.match(/^(catalog-\d+|team-\d+|convenio-\d+|acerca(?:-final)?-stat-\d+)-/)
      return !isRemoved(id) && !(owner && isRemoved(`block-${owner[1]}`))
        && !(isRemoved('block-local-service') && (/^local-|^coverage-/.test(id)))
        && !(isRemoved('block-transfer-service') && id.startsWith('transfer-'))
    }),
  })).filter(group => group.items.length > 0)
  const activeText = styleTargets.some(group => group.items.some(({ id }) => id === selectedText)) ? selectedText : styleTargets[0].items[0].id
  const recoveryItems = Object.entries(removedOriginals)
  const editServiceCopy = (id: string, value: string) => setSiteCopy(current => ({ ...current, [id]: value }))
  const serviceCopyField = (id: string, style: React.CSSProperties = SERVICE_TEXT, as: 'span' | 'p' = 'p') =>
    <ET id={id} value={siteCopy[id]} onChange={value => editServiceCopy(id, value)} editMode={editMode} style={{ borderColor: '#819396', ...style }} as={as} multiline />
  const servicePhotoOptions = ([
    { id: 'ceremonies-title', blockId: 'block-ceremonies', title: siteCopy['ceremonies-title'] },
    { id: 'service-velatorio-title', blockId: 'block-service-velatorio', title: siteCopy['service-velatorio-title'] },
    { id: 'local-title', blockId: 'block-local-service', title: svcLocalTitle },
    { id: 'paperwork-title', blockId: 'block-paperwork', title: siteCopy['paperwork-title'] },
    { id: 'transfer-title', blockId: 'block-transfer-service', title: svcNacTitle },
  ] as const).filter(({ id, blockId }) => !isRemoved(blockId) && (editMode || (!isRemoved(id) && !isHidden(id))))
  const activeServicePhotoId = servicePhotoOptions.find(option => option.id === servicePreview)?.id ?? servicePhotoOptions[0]?.id ?? 'general'
  const activeServicePhoto = servicePhotos[activeServicePhotoId]
  const updateServicePhoto = (change: Partial<ServicePhoto>, id: ServicePhotoId = activeServicePhotoId) => {
    if (change.src && servicePhotos[id].src.startsWith('blob:')) URL.revokeObjectURL(servicePhotos[id].src)
    setServicePhotos(current => ({ ...current, [id]: { ...current[id], ...change } }))
  }
  const servicePreviewProps = (id: ServicePhotoId) => ({
    photo: servicePhotos[id], active: activeServicePhotoId === id, onPreview: () => setServicePreview(id),
  })
  const extraService = (id: 'ceremonies' | 'service-velatorio' | 'paperwork', children?: ReactNode) =>
    <ServiceAccordionRow key={id} id={`${id}-title`} blockId={`block-${id}`} title={siteCopy[`${id}-title`]}
      onTitle={value => editServiceCopy(`${id}-title`, value)} editMode={editMode} {...servicePreviewProps(`${id}-title`)}>
      {serviceCopyField(`${id}-body`)}
      {children}
    </ServiceAccordionRow>
  const canEditOrnaments = editMode && !movingTexts && positionEditor !== 'contact'
  const activeOrnament = canEditOrnaments ? selectedOrnament : null
  const changeOrnament = (id: string, patch: Partial<OrnamentStyle>) =>
    setOrnamentDesigns(current => ({ ...current, [id]: { ...current[id], ...patch } }))

  return (
    <LanguageContext.Provider value={language}>
    <OrnamentContext.Provider value={{
      editable: canEditOrnaments, designs: ornamentDesigns, highlighted: activeOrnament?.id ?? '',
      select: (entry, keyboard) => {
        if (selectedOrnament?.id !== entry.id) {
          const bounds = document.getElementById(`ornament-${entry.id}`)?.getBoundingClientRect()
          if (bounds) setOrnamentPanelSide({
            nearBottom: bounds.top + bounds.height / 2 > window.innerHeight / 2,
            nearRight: bounds.left + bounds.width / 2 > window.innerWidth / 2,
          })
        }
        setSelectedOrnament(entry)
        if (keyboard) requestAnimationFrame(() => document.getElementById('ornament-panel')?.focus({ preventScroll: true }))
      },
      move: (id, x, y) => changeOrnament(id, { x, y }),
    }}>
    <ImageFitContext.Provider value={{ fits: imageFits, setFit: (id, fit) => setImageFits(current => ({ ...current, [id]: fit })) }}>
    <TextDesignContext.Provider value={{ designFor, selectText: setSelectedText, moving: movingTexts, selected: selectedText, isHidden, isRemoved, removeOriginal, duplicateText }}>
    <div lang={language} className="overflow-x-clip" data-moving-texts={movingTexts || undefined}
      onPointerDownCapture={startTextDrag} onPointerMove={moveTextDrag}
      onPointerUp={e => { moveTextDrag(e); stopTextDrag(e) }}
      onPointerCancel={stopTextDrag} onLostPointerCapture={stopTextDrag}
      onFocusCapture={e => {
        if (!movingTexts) return
        const id = (e.target as Element).closest<HTMLElement>('[data-text-target]')?.dataset.textTarget
        if (id) setSelectedText(id)
      }}
      onClickCapture={e => {
        if (!movingTexts) return
        const target = (e.target as Element).closest<HTMLElement>('[data-text-target]')
        if (!target?.dataset.textTarget) return
        e.preventDefault()
        e.stopPropagation()
        target.focus({ preventScroll: true })
        setSelectedText(target.dataset.textTarget)
      }}
      onKeyDownCapture={e => {
        if (!movingTexts) return
        const target = (e.target as Element).closest<HTMLElement>('[data-text-target]')
        const id = target?.dataset.textTarget
        if (!target || !id || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
        e.preventDefault()
        const nudge = e.shiftKey ? 10 : 2
        const travel = getTextTravel(target)
        const dx = limit(e.key === 'ArrowLeft' ? -nudge : e.key === 'ArrowRight' ? nudge : 0, travel.left, travel.right)
        const dy = limit(e.key === 'ArrowUp' ? -nudge : e.key === 'ArrowDown' ? nudge : 0, travel.top, travel.bottom)
        setSelectedText(id)
        setTextPosition(id, (textDesigns[id]?.x ?? 0) + dx / Math.min(1, window.innerWidth / 1000),
          (textDesigns[id]?.y ?? 0) + dy / Math.min(1, window.innerHeight / 720))
      }}
      style={{ fontFamily: "'Crimson Text', serif", background: 'linear-gradient(180deg, #100d0a, #19130f 28%, #100d0b 66%, #15100d)', color: '#f5f0e8' }}>
      {movingTexts && centerGuide && centerGuide.bottom > centerGuide.top && createPortal(
        <div aria-hidden="true" className="pointer-events-none fixed z-[220] w-0 -translate-x-1/2 border-l-2 border-dashed border-cyan-300"
          style={{ left: centerGuide.x, top: centerGuide.top, height: centerGuide.bottom - centerGuide.top }} />,
        document.body,
      )}

      {/* ——— FIXED NAV ——— */}
      <header id="site-header" style={{
        position: 'sticky', top: 0, left: 0, right: 0,
        zIndex: editMode ? 40 : 20,
        background: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
      }}>
        {editMode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.4)', flexWrap: 'wrap' }}>
            <span style={{ fontFamily: "'Crimson Text', serif", fontSize: '11px', letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>✎ Modo Edición</span>
            <div style={{ flex: 1 }} />
            <button onClick={() => logoRef.current?.click()} style={editBarBtn}>🖼 Logo nav</button>
            <button onClick={() => setFloatImg(fi => fi ? fi : { src: '', x: 80, y: 120, w: 200 })} style={editBarBtn}>➕ Imagen flotante</button>
            <button onClick={() => {
              setBgUrl(''); setServiciosBgUrl(''); setCatalogBgUrl(''); setVelatorioBgUrl(''); setEquipoBgUrl(''); setConveniosBgUrl(''); setContactoBgUrl('')
              setAboutSections(current => ({ acerca: { ...current.acerca, background: '' }, 'acerca-final': { ...current['acerca-final'], background: '' } }))
              setTeamMembers(members => members.map(member => ({ ...member, img: '' })))
              setImageFits(current => Object.fromEntries(Object.entries(current).filter(([id]) => !id.startsWith('background-') && !id.startsWith('team-image-'))))
              setLogoSrc(logoImg); setNavLogoSrc(navLogoImg)
            }} style={{ ...editBarBtn, borderColor: 'rgba(255,100,100,0.35)', color: 'rgba(255,150,150,0.8)' }}>↩ Restaurar imágenes</button>
            <button type="button" aria-expanded={textPanelOpen} aria-controls={textPanelOpen ? 'text-style-panel' : undefined}
              className="min-h-11 rounded-sm border border-white/45 px-3 text-sm font-semibold text-white aria-expanded:bg-white aria-expanded:text-black focus-visible:outline-2 focus-visible:outline-white"
              onClick={() => { setTextPanelOpen(open => !open); setPositionEditor(null); setMovingTexts(false); setRecoveryOpen(false) }}>Estilo de textos</button>
            <button ref={moveToggleRef} type="button" aria-pressed={movingTexts}
              className="min-h-11 rounded-sm border border-white/45 px-3 text-sm font-semibold text-white aria-pressed:bg-white aria-pressed:text-black focus-visible:outline-2 focus-visible:outline-white"
              onClick={() => { setMovingTexts(moving => !moving); setTextPanelOpen(false); setPositionEditor(null); setRecoveryOpen(false) }}>Mover textos</button>
            <button ref={recoveryButton} type="button" className={originalActionClass} aria-expanded={recoveryOpen}
              aria-controls={recoveryOpen ? 'removed-content' : undefined}
              onClick={() => { setRecoveryOpen(open => !open); setTextPanelOpen(false); setPositionEditor(null); setMovingTexts(false) }}>
              Bloques eliminados ({recoveryItems.length})
            </button>
            <button type="button" className={originalActionClass} aria-expanded={positionEditor === 'contact'}
              aria-controls={positionEditor === 'contact' ? 'floating-contact-editor' : undefined}
              onClick={() => { setTextPanelOpen(false); setMovingTexts(false); setRecoveryOpen(false); setPositionEditor(current => current === 'contact' ? null : 'contact') }}>
              Botón Contáctanos
            </button>
            <button onClick={() => { setEditMode(false); setSelectedOrnament(null); setPositionEditor(null); setTextPanelOpen(false); setMovingTexts(false); setRecoveryOpen(false) }} style={{ ...editBarBtn, borderColor: 'rgba(255,255,255,0.4)', color: '#fff' }}>✓ Listo</button>
            {recoveryOpen && <div id="removed-content" className="grid max-h-[35dvh] w-full gap-2 overflow-y-auto rounded border border-white/25 bg-[#15100d] p-3 text-sm">
              {recoveryItems.length === 0 ? <p>No hay bloques originales eliminados.</p> : recoveryItems.map(([id, label]) => (
                <div key={id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 py-1">
                  <span className="min-w-0 break-words">{label}</span>
                  <button type="button" aria-label={`Recuperar ${label}`} className={originalActionClass} onClick={() => restoreOriginal(id)}>Recuperar</button>
                </div>
              ))}
            </div>}
            {movingTexts && <p id="text-move-instructions" role="status" className="w-full text-sm text-white">Pasa el mouse sobre un texto y arrastra la cruz de su esquina. Con el teclado, selecciónalo con Tab y muévelo con las flechas.</p>}
            {textPanelOpen && <TextStylePanel options={styleTargets} selected={activeText}
              setSelected={setSelectedText} design={textDesigns[activeText] ?? {}} copy={siteCopy[activeText]}
              canHide={!activeText.startsWith('nav-') && !activeText.startsWith('gallery-') && activeText !== 'catalog-action'}
              onCopy={value => setSiteCopy(current => ({ ...current, [activeText]: value }))}
              onDesign={patch => setTextDesigns(current => ({ ...current, [activeText]: { ...current[activeText], ...patch } }))}
              onMove={() => { setMovingTexts(true); setTextPanelOpen(false); setPositionEditor(null); moveToggleRef.current?.focus() }}
              onReset={() => setTextDesigns(current => ({ ...current, [activeText]: { hidden: current[activeText]?.hidden } }))} />}
            <div className="flex w-full flex-wrap items-center gap-x-3 text-sm text-white">
              {([{ id: 'logo', label: 'Posición del logo' }, { id: 'links', label: 'Posición de los enlaces' }] as const).map(({ id, label }) => (
                <button key={id} type="button" aria-expanded={positionEditor === id} aria-controls={positionEditor === id ? 'nav-position-editor' : undefined}
                  onClick={() => { setTextPanelOpen(false); setMovingTexts(false); setRecoveryOpen(false); setPositionEditor(current => current === id ? null : id) }}
                  className="min-h-11 cursor-pointer rounded-sm border border-white/40 px-3 font-semibold aria-expanded:bg-white aria-expanded:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  {label}
                </button>
              ))}
              <div className="flex min-w-0 flex-1 basis-[220px] items-center gap-2 sm:max-w-xs">
                <label htmlFor="nav-logo-size" className="shrink-0 font-semibold">Tamaño del logo</label>
                <input id="nav-logo-size" type="range" min={50} max={150} step={5}
                  value={navLogoSize} onChange={e => setNavLogoSize(e.currentTarget.valueAsNumber)}
                  aria-valuetext={`${navLogoSize}% del tamaño original`}
                  className="h-11 min-w-0 flex-1 cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-white" />
                <output htmlFor="nav-logo-size" className="w-10 shrink-0 text-right tabular-nums">{navLogoSize}%</output>
              </div>
              <button type="button" onClick={() => { setNavLogoPosition(40); setMobileLogoPosition(90); setNavLogoSize(100); setNavLogoY(0) }}
                className="min-h-11 cursor-pointer rounded-sm px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white">
                Restablecer logo
              </button>
            </div>
            {positionEditor === 'contact' && (
              <div id="floating-contact-editor" className="grid max-h-[35dvh] w-full gap-3 overflow-y-auto rounded border border-white/25 bg-[#15100d] p-3 text-sm text-white">
                <p>Arrastra el botón Contáctanos a donde prefieras o ajusta su posición aquí.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid min-w-0 content-start gap-1">Número de WhatsApp
                    <input type="tel" autoComplete="off" value={whatsapp} placeholder="Código de país y número"
                      aria-invalid={Boolean(whatsapp.trim() && !contactNumber(whatsapp, true))} className={blockControl}
                      onChange={event => setWhatsapp(event.target.value)} />
                    <span className="text-[#e1cbb5]">Incluye el código de país. Para Chile, usa +56.</span>
                    {whatsapp.trim() && !contactNumber(whatsapp, true) && <span className="text-[#ffc5ba]">Revisa el número ingresado.</span>}
                  </label>
                  <label className="grid min-w-0 content-start gap-1">Número de teléfono fijo
                    <input type="tel" autoComplete="off" value={phone} className={blockControl}
                      aria-invalid={Boolean(phone.trim() && !contactNumber(phone))} onChange={event => setPhone(event.target.value)} />
                    {phone.trim() && !contactNumber(phone) && <span className="text-[#ffc5ba]">Revisa el número ingresado.</span>}
                  </label>
                  <ImageRange label="Posición horizontal" min={0} max={100} value={contactPosition.x} onChange={x => setContactPosition(current => ({ ...current, x }))} />
                  <ImageRange label="Posición vertical" min={0} max={100} value={contactPosition.y} onChange={y => setContactPosition(current => ({ ...current, y }))} />
                </div>
                <button type="button" className={`justify-self-start ${originalActionClass}`} onClick={() => setContactPosition(DEFAULT_CONTACT_POSITION)}>Restablecer posición</button>
              </div>
            )}
            {(positionEditor === 'logo' || positionEditor === 'links') && (
              <div id="nav-position-editor" className="flex w-full flex-wrap items-center gap-x-3 text-sm text-white">
                <span className="font-semibold">{editingLinksPosition ? 'Mover enlaces (en escritorio)' : 'Mover logo'}</span>
                <div className="hidden min-w-0 flex-1 basis-[220px] items-center gap-2 sm:max-w-xs min-[1024px]:flex">
                  <span aria-hidden="true">Izquierda</span>
                  <input aria-label={editingLinksPosition ? 'Mover enlaces' : 'Mover logo'} type="range"
                    min={0} max={100}
                    value={editingLinksPosition ? navLinksPosition : navLogoPosition}
                    onChange={e => (editingLinksPosition ? setNavLinksPosition : setNavLogoPosition)(e.currentTarget.valueAsNumber)}
                    className="h-11 min-w-0 flex-1 cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-white" />
                  <span aria-hidden="true">Derecha</span>
                </div>
                {editingLinksPosition ? (
                  <>
                    <p className="min-[1024px]:hidden">Este ajuste solo se aplica al menú de escritorio.</p>
                    <button type="button" onClick={() => setNavLinksPosition(45)}
                      className="hidden min-h-11 cursor-pointer rounded-sm px-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-white min-[1024px]:inline-block">Restablecer enlaces</button>
                  </>
                ) : (
                  <div className="flex min-w-0 flex-1 basis-[220px] items-center gap-2 min-[1024px]:hidden">
                    <span aria-hidden="true">Izquierda</span>
                    <input aria-label="Mover logo en móvil" type="range" min={0} max={100} value={mobileLogoPosition}
                      onChange={e => setMobileLogoPosition(e.currentTarget.valueAsNumber)}
                      className="h-11 min-w-0 flex-1 cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-white" />
                    <span aria-hidden="true">Derecha</span>
                  </div>
                )}
                {!editingLinksPosition && <div className="min-w-0 flex-1 basis-[180px] sm:max-w-xs">
                  <ImageRange label="Posición vertical del logo" min={-12} max={12} value={navLogoY} onChange={setNavLogoY} unit=" px" />
                </div>}
              </div>
            )}
            <input ref={logoRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => {
              const file = e.target.files?.[0]
              if (file) setNavLogoSrc(URL.createObjectURL(file))
              e.target.value = ''
            }} />
          </div>
        )}

        {/* Cross glimmers */}
        <div aria-hidden={canEditOrnaments ? undefined : true}
          className={`pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden ${canEditOrnaments ? 'z-[2] h-[68px]' : 'top-0'}`}>
          {[
            { left: '6%',  top: '18%', size: 13, delay: '0s',    dur: '4.2s' },
            { left: '18%', top: '60%', size: 9,  delay: '1.1s',  dur: '5.5s' },
            { left: '32%', top: '25%', size: 11, delay: '2.3s',  dur: '3.8s' },
            { left: '50%', top: '55%', size: 8,  delay: '0.6s',  dur: '6s'   },
            { left: '65%', top: '20%', size: 12, delay: '1.8s',  dur: '4.7s' },
            { left: '78%', top: '65%', size: 10, delay: '3.1s',  dur: '5s'   },
            { left: '90%', top: '30%', size: 9,  delay: '0.3s',  dur: '4s'   },
          ].map((c, i) => (
            <Ornament key={i} id={`nav-spark-${i}`} label={`Banner superior · destello ${i + 1}`} opacity={55} shape="custom"
              className="absolute" style={{ left: c.left, top: c.top, width: c.size, height: c.size }}>
              <div className={`relative size-full ${editMode ? '' : 'motion-safe:animate-(--glimmer)'}`}
                style={{ '--glimmer': `crossGlimmer ${c.dur} ${c.delay} infinite ease-in-out` } as React.CSSProperties}>
                <span className="absolute top-0 left-1/2 h-full w-px -translate-x-1/2 bg-current" />
                <span className="absolute top-[35%] left-0 h-px w-full bg-current" />
              </div>
            </Ornament>
          ))}
        </div>

        <div className="relative flex min-h-[68px] items-center py-1 pl-3 pr-[11.5rem] min-[1024px]:pr-36">
          {/* Divide one shared strip of spare space before, between and after the items. */}
          <span aria-hidden="true" className="basis-0 min-[1024px]:hidden" style={{ flexGrow: mobileLogoPosition }} />
          {logoAfterLinks && <span aria-hidden="true" className="hidden basis-0 min-[1024px]:order-0 min-[1024px]:block" style={{ flexGrow: navLinksPosition }} />}
          <span aria-hidden="true" className={`hidden basis-0 min-[1024px]:block ${logoAfterLinks ? 'min-[1024px]:order-5' : 'min-[1024px]:order-1'}`} style={{ flexGrow: logoGapBefore }} />
          <button type="button" onClick={() => scrollTo('inicio')} aria-label={t('Funeraria Jesús Nazareno — Inicio')}
            className={`flex min-h-11 min-w-0 max-w-[88%] cursor-pointer items-center rounded-sm text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [--logo-base-width:10rem] min-[1024px]:max-w-full min-[1200px]:[--logo-base-width:12rem] ${logoAfterLinks ? 'min-[1024px]:order-6' : 'min-[1024px]:order-2'}`}
            style={{ width: navLogoWidth }}>
            <img src={navLogoSrc} alt="Funeraria Jesús Nazareno" className={`block w-full object-contain ${navLogoPosition < 25 ? 'min-[1024px]:object-left' : 'min-[1024px]:object-right'} object-right`}
              style={{ height: `${56 * navLogoSize / 100}px`, translate: `0 ${navLogoY}px` }}
              onError={() => { if (navLogoSrc !== navLogoImg) setNavLogoSrc(navLogoImg) }} />
          </button>
          <span aria-hidden="true" className="basis-0 min-[1024px]:hidden" style={{ flexGrow: 100 - mobileLogoPosition }} />
          <span aria-hidden="true" className={`hidden basis-0 min-[1024px]:block ${logoAfterLinks ? 'min-[1024px]:order-7' : 'min-[1024px]:order-3'}`} style={{ flexGrow: logoGapAfter }} />
          <nav aria-label={t('Navegación principal')} className={`hidden min-w-0 max-w-[76%] flex-wrap min-[1024px]:order-4 min-[1024px]:flex ${logoAfterLinks ? 'mr-3' : 'ml-3'}`}>
            {NAV_LINKS.map((link, i) => (
              <div key={link.id} className="relative flex min-w-0 max-w-full">
              <button data-text-target={`nav-${link.id}`} onClick={() => scrollTo(link.id)} aria-current={active === link.id ? 'location' : undefined}
                className="min-h-11 max-w-full px-2 break-words focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white min-[1280px]:px-3"
                style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontFamily: "'Crimson Text', serif", fontSize: '14px',
                letterSpacing: '0.12em', textTransform: 'uppercase',
                color: active === link.id ? '#ffffff' : '#dedbd6',
                position: 'relative', transition: 'color 0.25s',
                fontWeight: active === link.id ? 600 : 400,
                ...designFor(`nav-${link.id}`),
              }}>
                {t(siteCopy[`nav-${link.id}`] || link.label)}
                {active === link.id && <span style={{ position: 'absolute', bottom: '6px', left: '50%', transform: 'translateX(-50%)', width: '20px', height: '1px', background: 'rgba(255,255,255,0.6)' }} />}
                <TextMoveHandle id={`nav-${link.id}`} />
              </button>
              {i < NAV_LINKS.length - 1 && <Ornament id={`nav-${link.id}-divider`} label={`Menú · línea después de ${link.label}`}
                vertical opacity={10} className="absolute inset-y-0 right-0 z-10 w-px" />}
              </div>
            ))}
          </nav>
          {!logoAfterLinks && <span aria-hidden="true" className="hidden basis-0 min-[1024px]:order-7 min-[1024px]:block" style={{ flexGrow: 100 - navLinksPosition }} />}

          <div className="absolute top-1/2 right-2 z-10 flex -translate-y-1/2 items-center gap-1.5 sm:right-3">
            <button type="button" className="min-h-11 min-w-11 rounded border border-white/30 text-base text-[#f8efe2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-[1024px]:hidden"
              onClick={() => setMenuOpen(open => !open)} aria-label={t(menuOpen ? 'Cerrar menú' : 'Abrir menú')} aria-expanded={menuOpen} aria-controls="mobile-navigation">
              {menuOpen ? '✕' : '☰'}
            </button>
            <button type="button" aria-label={language === 'es' ? 'Cambiar idioma a inglés' : 'Switch language to Spanish'}
              onClick={() => setLanguage(current => current === 'es' ? 'en' : 'es')}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[#a7895f] bg-[#292118] px-2 font-sans text-sm text-[#e4d5c0] hover:bg-[#3b2e20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#efc98d]">
              <span lang="es" className={language === 'es' ? 'font-semibold text-[#fff2dc] underline decoration-[#c9a56c] underline-offset-4' : ''}>Español</span>
              <span aria-hidden="true">/</span>
              <span lang="en" className={language === 'en' ? 'font-semibold text-[#fff2dc] underline decoration-[#c9a56c] underline-offset-4' : ''}>English</span>
            </button>
          </div>

        </div>

          <nav id="mobile-navigation" aria-label={t('Navegación móvil')} className={menuOpen ? 'flex flex-col min-[1024px]:hidden' : 'hidden'}
            style={{ borderTop: '1px solid rgba(255,255,255,0.1)', background: 'rgba(10,8,6,0.95)', backdropFilter: 'blur(14px)' }}>
            {NAV_LINKS.map(link => (
              <button key={link.id} data-text-target={`nav-${link.id}`} onClick={() => scrollTo(link.id)} className="min-h-11 break-words focus-visible:outline-2 focus-visible:outline-white"
                style={{ background: 'none', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.07)', cursor: 'pointer', fontFamily: "'Crimson Text', serif", fontSize: '14px', letterSpacing: '0.18em', textTransform: 'uppercase', color: active === link.id ? '#ffffff' : '#dedbd6', padding: '14px 24px', textAlign: 'left', ...designFor(`nav-${link.id}`) }}>
                {t(siteCopy[`nav-${link.id}`] || link.label)}
                <TextMoveHandle id={`nav-${link.id}`} />
              </button>
            ))}
          </nav>
      </header>

      {/* ——— PASSWORD MODAL ——— */}
      <dialog ref={accessDialog} id="admin-access" aria-labelledby="admin-access-title"
        className="m-auto max-h-[90dvh] w-[min(380px,calc(100%-2rem))] overflow-y-auto border-0 bg-transparent p-0 text-center text-[#f5f0e8] backdrop:bg-black/80 backdrop:backdrop-blur-sm"
        onCancel={event => { event.preventDefault(); dismissAccess() }}
        onClick={event => { if (event.target === event.currentTarget) dismissAccess() }}>
        <form className="grid gap-4 p-6 sm:p-10" onSubmit={event => { event.preventDefault(); handlePw() }}>
          <Ornament id="admin-dialog-cross" label="Acceso restringido · cruz del formulario" opacity={100} shape="custom" className="mx-auto size-6">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 3v18M5 9h14" />
            </svg>
          </Ornament>
          <h2 id="admin-access-title" className="text-sm tracking-[0.18em] uppercase text-[#dedbd6]">{t('Acceso restringido')}</h2>
          <label htmlFor="admin-access-password" className="font-['Playfair_Display',serif] text-xl">{t('Ingrese la clave')}</label>
          <input ref={accessInput} id="admin-access-password" type="password" value={pwInput}
            aria-invalid={pwError} aria-describedby={pwError ? 'admin-access-error' : undefined}
            onChange={e => { setPwInput(e.target.value); setPwError(false) }} placeholder="••••••••••••"
            className="min-h-11 w-full border-0 bg-white/10 px-3 text-center text-base tracking-widest focus-visible:outline-2 focus-visible:outline-white" />
          {pwError && <p id="admin-access-error" role="alert" className="text-sm text-[#ffc5ba]">{t('Clave incorrecta. Inténtelo de nuevo.')}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={dismissAccess}
              className="min-h-11 flex-1 cursor-pointer rounded-sm px-3 text-sm text-[#dedbd6] focus-visible:outline-2 focus-visible:outline-white">{t('Cancelar')}</button>
            <button type="submit"
              className="min-h-11 flex-1 cursor-pointer rounded-sm bg-[#f5f0e8] px-3 text-sm font-semibold text-[#0e0c09] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{t('Ingresar')}</button>
          </div>
        </form>
      </dialog>

      {renderPageSections({
      inicio: <section id="inicio" style={{ position: 'relative', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <SectionBackdrop src={bgUrl} shade="linear-gradient(to bottom, rgba(5,4,2,0.7), rgba(5,4,2,0.48) 45%, rgba(5,4,2,0.72))" />
        <Ornament id="hero-top-line" label="Inicio · línea superior" opacity={20} shape="custom" className="absolute inset-x-0 top-0 z-[2] h-px"
          style={{ background: 'linear-gradient(90deg,transparent,currentColor,transparent)' }} />
        {editMode && <BgEditOverlay src={bgUrl} onSrc={setBgUrl} />}

        <div style={{ position: 'relative', zIndex: 3, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '48px 24px 80px' }}>
          {editMode && (
            <div style={{ width: '220px', marginBottom: '14px' }}>
              <ET id="hero-tagline" value={heroTagline} onChange={setHeroTagline} editMode={editMode} style={{ fontFamily: "'Crimson Text', serif", fontSize: '14px', letterSpacing: '0.35em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.55)', textAlign: 'center' }} />
            </div>
          )}

          <div style={{ maxWidth: '860px', width: '100%', marginBottom: '4px' }}>
            <ET id="hero-title" as="h1" value={heroH1} onChange={setHeroH1} editMode={editMode} style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(34px,5.5vw,74px)', fontWeight: 500, fontStyle: 'italic', color: '#ffffff', lineHeight: '1.15', textShadow: '0 2px 28px rgba(0,0,0,0.6)', textAlign: 'center' }} />
          </div>
          <div style={{ maxWidth: '860px', width: '100%', marginBottom: '24px' }}>
            <ET id="hero-subtitle" value={heroH2} onChange={setHeroH2} editMode={editMode} style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(34px,5.5vw,74px)', fontWeight: 400, fontStyle: 'italic', color: 'rgba(255,255,255,0.65)', lineHeight: '1.15', textShadow: '0 2px 28px rgba(0,0,0,0.6)', textAlign: 'center' }} />
          </div>

          <Ornament id="hero-line" label="Inicio · separador central" opacity={30} className="mx-auto mb-6 h-px w-[52px]" />

          <div style={{ maxWidth: '560px', width: '100%' }}>
            <ET id="hero-body" value={heroBody} onChange={setHeroBody} editMode={editMode} multiline style={{ fontFamily: "'Crimson Text', serif", fontSize: 'clamp(16px,2vw,21px)', color: 'rgba(255,255,255,0.55)', lineHeight: '1.8', textAlign: 'center' }} />
          </div>
        </div>
      </section>,

      acerca: <AboutSection id="acerca" content={aboutSections.acerca} editMode={editMode}
        onChange={update => setAbout('acerca', update)} />,

      'acerca-final': <AboutSection id="acerca-final" content={aboutSections['acerca-final']} editMode={editMode}
        onChange={update => setAbout('acerca-final', update)} />,

      servicios: <section id="servicios">
        <div className={`relative px-6 pt-[clamp(48px,5vw,88px)] text-[#f8efe2] sm:px-[5vw] ${editMode ? 'pb-44' : 'pb-[clamp(54px,5.5vw,90px)]'}`}>
          <SectionBackdrop src={serviciosBgUrl} />
          {editMode && <BgEditOverlay src={serviciosBgUrl} onSrc={setServiciosBgUrl} />}
          <div className="relative z-[2] mx-auto grid max-w-[1180px] items-start gap-y-8 lg:grid-cols-[1.14fr_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-[clamp(2rem,5.5vw,5rem)]">
            <div className="grid min-w-0 gap-4 lg:col-start-1 lg:row-start-1">
              <div className="flex min-w-0 items-center gap-2.5 sm:w-fit">
                <Ornament id="services-kicker-line-left" label="Servicios · línea izquierda de la etiqueta" color={SERVICE_RULE} className="h-px w-5 shrink-0 sm:w-7" />
                {serviceCopyField('services-kicker', { color: '#e0c497', fontSize: '14px', letterSpacing: '0.13em', textTransform: 'uppercase', lineHeight: 1.35 }, 'span')}
                <Ornament id="services-kicker-line-right" label="Servicios · línea derecha de la etiqueta" color={SERVICE_RULE} className="h-px w-5 shrink-0 sm:w-7" />
              </div>
              <div>
                <ET id="servicios-title" as="h2" value={serviciosSectionTitle} onChange={setServiciosSectionTitle} editMode={editMode}
                  style={{ borderColor: '#819396', fontFamily: "'Playfair Display', Georgia, serif", fontSize: 'clamp(2rem,3.65vw,3.7rem)', lineHeight: 1.08, letterSpacing: '0.012em', textTransform: 'uppercase', color: SERVICE_INK }} />
                {serviceCopyField('services-emphasis', { fontFamily: "'Playfair Display', Georgia, serif", fontStyle: 'italic', fontSize: 'clamp(2rem,3.65vw,3.7rem)', lineHeight: 1.08, maxWidth: '13em', textWrap: 'balance', color: SERVICE_INK })}
              </div>
              <div className="min-w-0 max-w-[34rem]">{serviceCopyField('services-intro', SERVICE_TEXT)}</div>
            </div>
            <ServicesPortrait src={activeServicePhoto.src} onSrc={src => updateServicePhoto({ src })} alt={activeServicePhoto.alt} onAlt={alt => updateServicePhoto({ alt })}
              detailSrc={servicePhotos.general.src} onDetailSrc={src => updateServicePhoto({ src }, 'general')}
              photoId={activeServicePhotoId} options={servicePhotoOptions.length ? servicePhotoOptions : [{ id: 'general', title: 'Foto general' }]} onPreview={setServicePreview}
              caption={siteCopy['services-photo-caption']} onCaption={value => editServiceCopy('services-photo-caption', value)} editMode={editMode} />
            <div className="relative ml-1 min-w-0 lg:col-start-1 lg:row-start-2">
                <Ornament id="services-timeline-rule" label="Servicios · guía vertical" color={SERVICE_RULE} opacity={45} className="absolute top-7 bottom-7 left-0 w-px" />
                {extraService('ceremonies')}
                {extraService('service-velatorio', <a href="#velatorio" className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-[#efdbac] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#efc98d]">{t('Conoce nuestro velatorio')} <span aria-hidden="true" className="ml-2">→</span></a>)}
                <ServiceAccordionRow id="local-title" blockId="block-local-service" title={svcLocalTitle} onTitle={setSvcLocalTitle} editMode={editMode} {...servicePreviewProps('local-title')}>
                  <ET id="local-body" value={svcLocalBody} onChange={setSvcLocalBody} editMode={editMode} multiline as="p" style={{ ...SERVICE_TEXT, borderColor: '#819396' }} />
                  <ul className="grid gap-1">
                    {svcBullets.map((bullet, i) => !isRemoved(`coverage-${i}`) && (editMode || !isHidden(`coverage-${i}`)) && (
                      <li key={i} className="flex items-center gap-3">
                        <Ornament id={`coverage-${i}-dot`} label={`Servicios · viñeta de ${bullet}`} color={SERVICE_INK} opacity={65} as="span" className="inline-block size-1.5 shrink-0 rounded-full" />
                        <ET id={`coverage-${i}`} value={bullet} onChange={value => setSvcBullets(current => current.map((item, index) => index === i ? value : item))}
                          editMode={editMode} style={{ ...SERVICE_TEXT, borderColor: '#819396', flex: 1 }} />
                      </li>
                    ))}
                  </ul>
                </ServiceAccordionRow>
                {extraService('paperwork')}
                <ServiceAccordionRow id="transfer-title" blockId="block-transfer-service" title={svcNacTitle} onTitle={setSvcNacTitle} editMode={editMode} {...servicePreviewProps('transfer-title')}>
                  <ET id="transfer-body" value={svcNacBody} onChange={setSvcNacBody} editMode={editMode} multiline as="p" style={{ ...SERVICE_TEXT, borderColor: '#819396' }} />
                  {!isRemoved('transfer-quote') && (editMode || !isHidden('transfer-quote')) && <div className="relative mt-2 pt-4">
                    <Ornament id="transfer-quote-line" label="Servicios · separador de la cita" color={SERVICE_RULE} opacity={35} className="absolute inset-x-0 top-0 h-px" />
                    <ET id="transfer-quote" value={svcQuote} onChange={setSvcQuote} editMode={editMode} multiline as="p"
                      style={{ ...SERVICE_TEXT, borderColor: '#819396', fontStyle: 'italic' }} />
                  </div>}
                </ServiceAccordionRow>
                <Ornament id="services-final-rule" label="Servicios · línea inferior" color={SERVICE_RULE} opacity={35} className="ml-5 h-px w-[calc(100%-1.25rem)]" />
            </div>
          </div>
        </div>

        {/* ——— CATÁLOGO ——— */}
        <div id="catalogo" className={`relative bg-[#15110d] bg-[radial-gradient(ellipse_at_top_right,#30281b,transparent_62%)] ${editMode ? 'pb-36' : ''}`}>
          <SectionBackdrop src={catalogBgUrl} backgroundId="catalogo" />
          {editMode && <BgEditOverlay src={catalogBgUrl} onSrc={setCatalogBgUrl} backgroundId="catalogo" label="Cambiar fondo del catálogo" />}
          <div className="relative mx-auto grid max-w-[1320px] items-start gap-8 px-6 py-[clamp(44px,5vw,76px)] sm:px-10 lg:grid-cols-[minmax(0,0.64fr)_minmax(0,1fr)] lg:gap-[clamp(2rem,4vw,4rem)]">
            <Ornament id="catalog-top-line" label="Catálogo · separador superior" opacity={8} className="absolute inset-x-0 top-0 h-px" />
            <div className="min-w-0 lg:pt-12">
              <div className="mb-4 flex w-fit min-w-0 max-w-full items-center gap-2">
                <Ornament id="catalog-line" label="Catálogo · línea izquierda de la etiqueta" color="#c9ad7c" opacity={80} className="h-px w-5 shrink-0" />
                <ET id="catalog-label" as="p" value={siteCopy['catalog-label']} onChange={value => editServiceCopy('catalog-label', value)} editMode={editMode}
                  style={{ fontFamily: 'system-ui, sans-serif', fontSize: '14px', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#dbc29a' }} />
                <Ornament id="catalog-label-line-right" label="Catálogo · línea derecha de la etiqueta" color="#c9ad7c" opacity={80} className="h-px w-5 shrink-0" />
              </div>
              <div className="mb-4">
                <ET id="catalog-title" as="h3" value={siteCopy['catalog-title']} onChange={value => editServiceCopy('catalog-title', value)} editMode={editMode}
                  style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(2rem,3.25vw,3.25rem)', fontWeight: 500, color: '#f8eee0', lineHeight: 1.12 }} />
                <ET id="catalog-emphasis" as="p" value={siteCopy['catalog-emphasis']} onChange={value => editServiceCopy('catalog-emphasis', value)} editMode={editMode}
                  style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(2rem,3.25vw,3.25rem)', fontStyle: 'italic', color: '#f8eee0', lineHeight: 1.12 }} />
              </div>
              <ET id="catalog-intro" as="p" value={siteCopy['catalog-intro']} onChange={value => editServiceCopy('catalog-intro', value)} editMode={editMode} multiline
                style={{ maxWidth: '34ch', fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#e2d5c4', lineHeight: 1.65 }} />
              <ul className="relative mt-6 grid gap-1">
                {catalog.map((item, index) => !isRemoved(`block-catalog-${index}`) && (editMode || (!isRemoved(`catalog-${index}-name`) && !isHidden(`catalog-${index}-name`))) && (
                  <li key={index} className="relative">
                    <Ornament id={`catalog-${index}-list-line`} label={`${item.name} · guía vertical de la lista`} color="#c9ad7c" opacity={50} className="absolute top-5 bottom-0 left-[4px] w-px" />
                    <button type="button" aria-haspopup="dialog" onClick={() => setOpenGallery(index)}
                      className="group relative grid min-h-11 w-full justify-items-start gap-0.5 rounded-sm py-2 pl-6 text-left font-sans text-[#fff4e7] hover:text-[#ecd1a5] focus-visible:outline-2 focus-visible:outline-[#ecd1a5]">
                      <span aria-hidden="true" className="absolute top-[14px] left-0 size-2.5 rounded-full bg-[#bda278] ring-4 ring-[#17130f] group-hover:bg-[#f5d6a3]" />
                      <span className="text-sm font-semibold tracking-wide uppercase">{t(item.name)}</span>
                      {item.summary && <span className="text-sm text-[#dfd1bf]">{t(item.summary)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid min-w-0 gap-5 sm:grid-cols-2">
              {catalog.map((item, i) => (
                <CatalogCard key={i} item={item} index={i} action={siteCopy['catalog-action'] === SITE_COPY['catalog-action'] ? item.action ?? siteCopy['catalog-action'] : siteCopy['catalog-action']} editMode={editMode}
                  onName={v => updateCatalog(i, { name: v })}
                  onDesc={v => updateCatalog(i, { desc: v })}
                  onImg={v => updateCatalog(i, { img: v })}
                  onOpen={() => setOpenGallery(i)} />
              ))}
            </div>
            {editMode && !movingTexts && <button type="button" className={`w-fit lg:col-start-2 ${originalActionClass}`} onClick={() => {
              setCatalog(items => [...items, { name: 'Nueva categoría', desc: '', img: '' }])
              setGalleries(items => [...items, []])
            }}>Agregar categoría</button>}
          </div>
        </div>
      </section>,

      velatorio: <VelatorioSection title={siteCopy['velatorio-title']} onTitle={value => setSiteCopy(current => ({ ...current, 'velatorio-title': value }))}
        background={velatorioBgUrl} onBackground={setVelatorioBgUrl} editMode={editMode} />,

      equipo: <section id="equipo" style={{ position: 'relative', padding: 'clamp(64px,8vw,120px) clamp(24px,6vw,80px)' }}>
        <SectionBackdrop src={equipoBgUrl} />
        {editMode && <BgEditOverlay src={equipoBgUrl} onSrc={setEquipoBgUrl} />}
        <div style={{ maxWidth: '1100px', marginLeft: 'auto', marginRight: 'auto', position: 'relative', zIndex: 2 }}>
          <SectionTitle id="equipo" label={equipoSectionLabel} title={equipoSectionTitle} editMode={editMode}
            onTitle={setEquipoSectionTitle} onLabel={setEquipoSectionLabel} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '36px' }}>
            {teamMembers.map((m, i) => !isRemoved(`block-team-${i}`) && (
              <div key={i} style={{ textAlign: 'center' }}>
                <TeamPhoto member={m} index={i} editMode={editMode} onSrc={src => updateTeam(i, { img: src })} />
                <ET id={`team-${i}-name`} value={m.name} onChange={v => updateTeam(i, { name: v })} editMode={editMode}
                  style={{ fontFamily: "'Playfair Display', serif", fontSize: '18px', fontWeight: 500, color: '#ffffff', textAlign: 'center' }} />
                <ET id={`team-${i}-role`} value={m.role} onChange={v => updateTeam(i, { role: v })} editMode={editMode}
                  style={{ fontFamily: "'Crimson Text', serif", fontSize: '14px', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#dedbd6', textAlign: 'center' }} />
                <Ornament id={`team-${i}-line`} label={`Equipo · línea de ${m.name}`} opacity={20} className="mx-auto mt-3 h-px w-6" />
                {editMode && <RemoveOriginal id={`block-team-${i}`} label={`integrante ${m.name}`}>Eliminar integrante</RemoveOriginal>}
              </div>
            ))}
          </div>
          {editMode && !movingTexts && <button type="button" className={`mt-3 ${originalActionClass}`} onClick={() =>
            setTeamMembers(members => [...members, { name: 'Nuevo integrante', role: '', img: '' }])}>Agregar integrante</button>}
        </div>
      </section>,

      convenios: <section id="convenios" className={`relative bg-[#15120e] bg-[radial-gradient(ellipse_at_top_right,#2d2518,transparent_56%),radial-gradient(ellipse_at_bottom_left,#272014,transparent_38%)] px-6 pt-[clamp(48px,5vw,88px)] text-[#f8efe2] sm:px-10 ${editMode ? 'pb-44' : 'pb-[clamp(48px,5vw,88px)]'}`}>
        <SectionBackdrop src={conveniosBgUrl} />
        {editMode && <BgEditOverlay src={conveniosBgUrl} onSrc={setConveniosBgUrl} label="Cambiar fondo de Convenios" />}
        <div className="relative z-[2] mx-auto grid max-w-[1280px] items-start gap-8 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)] lg:gap-[clamp(2.5rem,5vw,5rem)]">
          <div className="min-w-0 lg:pt-8">
            <div className="mb-5 flex w-fit min-w-0 max-w-full items-center gap-2">
              <Ornament id="convenios-heading-line" label="Convenios · línea izquierda de la etiqueta" color="#bf9f6b" opacity={75} className="h-px w-5 shrink-0" />
              <ET id="convenios-label" value={conveniosSectionLabel} onChange={setConveniosSectionLabel} editMode={editMode}
                style={{ fontFamily: "'Crimson Text', serif", fontSize: '14px', lineHeight: 1.3, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#debf8f' }} />
              <Ornament id="convenios-kicker-line-right" label="Convenios · línea derecha de la etiqueta" color="#bf9f6b" opacity={75} className="h-px w-5 shrink-0" />
            </div>
            <ET id="convenios-title" as="h2" value={conveniosSectionTitle} onChange={setConveniosSectionTitle} editMode={editMode}
              style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(2.1rem,3.7vw,4rem)', lineHeight: 1.11, color: '#f8efe2' }} />
            <ET id="convenios-emphasis" as="p" value={siteCopy['convenios-emphasis']} onChange={value => editServiceCopy('convenios-emphasis', value)} editMode={editMode}
              style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(2.1rem,3.7vw,4rem)', fontStyle: 'italic', lineHeight: 1.11, color: '#f8efe2' }} />
            <div className="mt-4 max-w-[45ch]">
              <ET id="convenios-intro" as="p" value={conveniosIntro} onChange={setConveniosIntro} editMode={editMode} multiline
                style={{ fontFamily: "'Crimson Text', serif", fontSize: '18px', lineHeight: 1.5, color: '#e3d6c6' }} />
            </div>
            {!isRemoved('block-convenios-help') && <aside data-text-boundary className="mt-8 grid gap-2 rounded-xl border border-[#816b48]/55 bg-[#282117] p-4 sm:p-5 lg:mt-10">
              <div className="flex w-fit max-w-full items-center gap-1.5 rounded-full border border-[#8e754e]/60 bg-[#3a2f20] px-2.5 py-0.5">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0 text-[#e0bd87]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="8.5" /><path d="M12 8v4l2.5 1.5" /></svg>
                <ET id="convenios-help-kicker" value={siteCopy['convenios-help-kicker']} onChange={value => editServiceCopy('convenios-help-kicker', value)} editMode={editMode}
                  style={{ fontSize: '12px', letterSpacing: '0.055em', textTransform: 'uppercase', color: '#f0d1a0' }} />
              </div>
              <ET id="convenios-help-title" as="h3" value={siteCopy['convenios-help-title']} onChange={value => editServiceCopy('convenios-help-title', value)} editMode={editMode}
                style={{ fontFamily: "'Playfair Display', serif", fontSize: '20px', lineHeight: 1.3, color: '#f8efe2' }} />
              <ET id="convenios-help-body" as="p" value={siteCopy['convenios-help-body']} onChange={value => editServiceCopy('convenios-help-body', value)} editMode={editMode} multiline
                style={{ fontFamily: "'Crimson Text', serif", fontSize: '16px', color: '#e3d6c6', lineHeight: 1.4 }} />
              {editMode ? <>
                <ET id="convenios-help-action" value={siteCopy['convenios-help-action']} onChange={value => editServiceCopy('convenios-help-action', value)} editMode style={{ fontSize: '14px', color: '#f4dfbb' }} />
                <RemoveOriginal id="block-convenios-help" label="recuadro de orientación previsional">Quitar orientación</RemoveOriginal>
              </> : !isRemoved('convenios-help-action') && !isHidden('convenios-help-action') && <a href={coverageHref}
                className="mt-1 inline-flex min-h-11 w-fit max-w-full items-center gap-2 rounded-md border border-[#967a51]/75 bg-[#30271b] px-3 py-2 text-sm text-[#fff0d4] hover:bg-[#473722] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#efc98d]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 text-[#e1bc86]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a12 12 0 0 1-7-7l2-2-2-5Z" /></svg>
                {t(siteCopy['convenios-help-action'])} <span aria-hidden="true">→</span>
              </a>}
            </aside>}
          </div>
          <div className="grid min-w-0 gap-3">
            {convenios.map((c, i) => (
              <ConvenioEditCard key={i} c={c} index={i} editMode={editMode}
                onChange={(field, value) => updateConvenio(i, field, value)} />
            ))}
            <ET id="convenios-note" as="p" value={siteCopy['convenios-note']} onChange={value => editServiceCopy('convenios-note', value)} editMode={editMode}
              style={{ fontFamily: "'Crimson Text', serif", fontSize: '15px', color: '#ded0be', lineHeight: 1.45 }} />
            {editMode && !movingTexts && <button type="button" className={`w-fit ${originalActionClass}`} onClick={() =>
              setConvenios(items => [...items, { name: 'Nuevo convenio', desc: '' }])}>Agregar convenio</button>}
          </div>
        </div>
      </section>,

      contacto: <ContactSection editMode={editMode} copy={siteCopy} onCopy={editServiceCopy} callHref={coveragePhone ? coverageHref : ''}
        title={[contactoSectionTitle, setContactoSectionTitle]} kicker={[contactoSectionLabel, setContactoSectionLabel]}
        address={[address, setAddress]} city={[city, setCity]} phone={[phone, setPhone]} whatsapp={[whatsapp, setWhatsapp]}
        routeLabel={[mapsLabel, setMapsLabel]} mapUrl={[mapsUrl, setMapsUrl]} embedUrl={[mapsEmbedUrl, setMapsEmbedUrl]}
        background={[contactoBgUrl, setContactoBgUrl]} />,
      }, (id, label) => <SectionContentBlocks label={label} items={contentBlocks[id] ?? []} editMode={editMode}
        onAdd={kind => addBlock(id, kind)} onUpdate={(block, patch) => updateBlock(id, block, patch)}
        onRemove={block => removeBlock(id, block)} />)}

      {/* ——— FOOTER ——— */}
      <footer className="overflow-x-clip" style={{ background: 'linear-gradient(to bottom, transparent, #080604 64px)', padding: '28px 24px', textAlign: 'center' }}>
        {!isRemoved('block-footer-logo') && <div className="relative mx-auto mb-8 w-full" style={{ top: footerLogoOffset }}>
          <ImgEditor
            src={logoSrc}
            onSrc={setLogoSrc}
            alt="Jesús Nazareno"
            editMode={editMode}
            imgStyle={{ height: `${48 * footerLogoSize / 100}px`, width: '100%', marginInline: 'auto', objectFit: 'contain', translate: `${footerLogoX / 2}vw 0`, mixBlendMode: 'screen', filter: 'brightness(1.1)', display: 'block' }}
            overlayStyle={{ position: 'static', background: 'transparent' }}
          />
        </div>}
        {editMode && !isRemoved('block-footer-logo') && (
          <div className="mx-auto mb-4 grid w-full max-w-sm gap-1 rounded-sm border border-white/25 px-3 pt-3 text-left text-sm text-white">
            <label htmlFor="footer-logo-size" className="font-semibold">Tamaño del logo del pie de página</label>
            <div className="flex items-center gap-3">
              <input id="footer-logo-size" type="range" min={50} max={800} step={5}
                value={footerLogoSize} onChange={e => setFooterLogoSize(e.currentTarget.valueAsNumber)}
                aria-valuetext={`${footerLogoSize}% del tamaño original`}
                className="h-11 min-w-0 flex-1 cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" />
              <output htmlFor="footer-logo-size" className="w-12 shrink-0 text-right tabular-nums">{footerLogoSize}%</output>
            </div>
            <button type="button" onClick={() => setFooterLogoSize(100)}
              className="min-h-11 cursor-pointer justify-self-start rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Restablecer tamaño
            </button>
            <label htmlFor="footer-logo-position" className="mt-2 border-t border-white/25 pt-3 font-semibold">Posición vertical del logo</label>
            <div className="flex items-center gap-3">
              <span aria-hidden="true">Arriba</span>
              <input id="footer-logo-position" type="range" min={-24} max={24} step={1}
                value={footerLogoOffset} onChange={e => setFooterLogoOffset(e.currentTarget.valueAsNumber)}
                aria-valuetext={footerLogoOffset === 0 ? 'Posición original' : `${Math.abs(footerLogoOffset)} píxeles hacia ${footerLogoOffset < 0 ? 'arriba' : 'abajo'}`}
                className="h-11 min-w-0 flex-1 cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" />
              <span aria-hidden="true">Abajo</span>
            </div>
            <ImageRange label="Posición horizontal del logo" min={-50} max={50} value={footerLogoX} onChange={setFooterLogoX} />
            <button type="button" onClick={() => { setFooterLogoOffset(0); setFooterLogoX(0) }}
              className="min-h-11 cursor-pointer justify-self-start rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Restablecer posición
            </button>
            <div className="mb-2"><RemoveOriginal id="block-footer-logo" label="logo del pie de página">Eliminar logo</RemoveOriginal></div>
          </div>
        )}
        <ET id="footer-text" value={footerText} onChange={setFooterText} editMode={editMode}
          style={{ fontFamily: "'Crimson Text', serif", fontSize: '12px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.25)', textAlign: 'center' }} />
        {!editMode && (
          <div className="mt-2 flex justify-start">
            <button type="button" onClick={() => setShowPwModal(true)} aria-label={t('Acceso de administración')}
              aria-haspopup="dialog" aria-controls="admin-access"
              className="grid size-11 cursor-pointer place-items-center rounded-sm text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 3v18M5 9h14" />
              </svg>
            </button>
          </div>
        )}
      </footer>

      <style>{`
        input[readonly], textarea[readonly] { pointer-events: none; user-select: none; }
        input:not([readonly]):focus, textarea:not([readonly]):focus {
          border-color: rgba(255,255,255,0.7) !important;
          background: rgba(255,255,255,0.08) !important;
        }
        html { scroll-behavior: smooth; }
        [data-moving-texts] [data-text-target] { position: relative; }
        [data-moving-texts] [data-text-handle] { opacity: 0; pointer-events: none; }
        [data-moving-texts] [data-text-target]:hover > [data-text-handle],
        [data-moving-texts] [data-text-target]:focus-within > [data-text-handle],
        [data-moving-texts] [data-text-handle][data-selected] { opacity: 1; pointer-events: auto; }
        [data-moving-texts] [data-text-handle]:active { cursor: grabbing; }
        [data-moving-texts] [data-text-target]:hover, [data-moving-texts] [data-text-target]:focus-visible { outline: 2px dashed #f5f0e8; outline-offset: 2px; }
        @media (hover: none) {
          [data-moving-texts] [data-text-handle] { opacity: 1; pointer-events: auto; }
        }
        ::-webkit-scrollbar { width: 0; }
        @keyframes crossGlimmer {
          0%   { opacity: 0;    transform: scale(0.6); }
          20%  { opacity: 0.18; transform: scale(1); }
          50%  { opacity: 0.08; transform: scale(0.85); }
          75%  { opacity: 0.16; transform: scale(1.05); }
          100% { opacity: 0;    transform: scale(0.6); }
        }
      `}</style>

      {/* ——— GALLERY MODAL ——— */}
      {openGallery !== null && (
        <GalleryModal
          title={catalog[openGallery]?.name ?? ''}
          index={openGallery}
          copy={siteCopy}
          images={galleries[openGallery] ?? []}
          editMode={editMode}
          onAdd={src => addGalleryImg(openGallery, src)}
          onRemove={ii => removeGalleryImg(openGallery, ii)}
          onClose={() => { setOpenGallery(null); if (selectedOrnament?.id.startsWith(`catalog-${openGallery}-gallery-`)) setSelectedOrnament(null) }}
        />
      )}

      <FloatingContact position={contactPosition} onPosition={setContactPosition} whatsapp={whatsapp} phone={phone}
        positioning={editMode && positionEditor === 'contact'} />

      {activeOrnament && createPortal(
        <OrnamentPanel key={activeOrnament.id} entry={activeOrnament} design={ornamentDesigns[activeOrnament.id]} {...ornamentPanelSide}
          onChange={patch => changeOrnament(activeOrnament.id, patch)}
          onReset={() => setOrnamentDesigns(current => ({ ...current, [activeOrnament.id]: {} }))}
          onRemove={() => {
            removeOriginal(`ornament-${activeOrnament.id}`, activeOrnament.label)
            setSelectedOrnament(null)
          }}
          onClose={() => {
            setSelectedOrnament(null)
            document.getElementById(`ornament-${activeOrnament.id}`)?.focus({ preventScroll: true })
          }} />,
        document.body,
      )}

      {/* ——— FLOATING IMAGE ——— */}
      {floatImg && (
        <FloatingLogo
          img={floatImg}
          onUpdate={patch => setFloatImg(fi => fi ? { ...fi, ...patch } : fi)}
          onRemove={() => setFloatImg(null)}
          editMode={editMode}
        />
      )}
    </div>
    </TextDesignContext.Provider>
    </ImageFitContext.Provider>
    </OrnamentContext.Provider>
    </LanguageContext.Provider>
  )
}

// ——— Convenio card with inline editing + URL ———
const CONTACT_STREET_URL = 'https://www.google.com/maps/@?api=1&map_action=pano&pano=EVckeH9DraOZVeGiDqbp0g&heading=125.65&pitch=0.2&fov=75'
const CONTACT_ACTION = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-[#8e7651]/75 bg-[#392f22] px-3 py-2 text-center font-sans text-sm font-medium text-[#fff0da] hover:bg-[#4b3b28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#efc98d]'
const CONTACT_COPY: React.CSSProperties = { fontFamily: 'system-ui, sans-serif', fontSize: '14px', lineHeight: 1.5, color: '#e5d8c9' }
const CONTACT_GLYPHS = {
  phone: 'M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a12 12 0 0 1-7-7l2-2-2-5Z',
  whatsapp: 'M20.5 11.5a8.5 8.5 0 0 1-12.9 7.3L3 20l1.3-4.4A8.5 8.5 0 1 1 20.5 11.5Zm-12-4 .7-.5 1.4 2.7-1 .9a6 6 0 0 0 3.6 3.2l1-.9 2.3 1.4-.5.9c-.7 1.3-2.4.9-3.2.5-2.5-1.2-4.1-3-5-5.2-.4-1-.2-2.4.7-3Z',
  map: 'M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Zm-4.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
}

function ContactGlyph({ kind, small }: { kind: keyof typeof CONTACT_GLYPHS; small?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={`${small ? 'size-4' : 'size-7'} shrink-0 text-[#e0bd86]`}
    fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"><path d={CONTACT_GLYPHS[kind]} /></svg>
}

const CONTACT_METHODS = [
  { id: 'contact-phone-label', kind: 'phone', title: 'Llamada inmediata', note: 'contact-phone-note', action: 'Llamar ahora' },
  { id: 'contact-whatsapp', kind: 'whatsapp', title: 'WhatsApp de coordinación', note: 'contact-whatsapp-note', action: 'Mensaje por WhatsApp' },
  { id: 'contact-address-label', kind: 'map', title: 'Ubicación y cobertura', note: 'contact-coverage-note' },
] as const

type ContactField = [string, (value: string) => void]

function ContactSection({ editMode, copy, onCopy, callHref, title, kicker, address, city, phone, whatsapp, routeLabel, mapUrl, embedUrl, background }: {
  editMode: boolean; copy: Record<string, string>; onCopy: (id: string, value: string) => void; callHref: string
  title: ContactField; kicker: ContactField; address: ContactField; city: ContactField; phone: ContactField; whatsapp: ContactField
  routeLabel: ContactField; mapUrl: ContactField; embedUrl: ContactField; background: ContactField
}) {
  const t = useTranslation()
  const { isRemoved, isHidden, designFor } = useContext(TextDesignContext)
  const [photo, setPhoto] = useState('')
  const [showStreet, setShowStreet] = useState(false)
  const adjustment = useImageFit('contact-facade')
  const pan = useImagePan(editMode && Boolean(photo) && !showStreet, adjustment)
  const canShowMap = !isRemoved('block-contact-embed')
  const validEmbed = /^https?:\/\/[^\s]+$/i.test(embedUrl[0].trim()) ? embedUrl[0].trim() : ''
  const route = /^https?:\/\/[^\s]+$/i.test(mapUrl[0].trim()) ? mapUrl[0].trim() : ''
  const whatsappDigits = contactNumber(whatsapp[0], true)
  const isVisible = (id: string) => !isRemoved(id) && (editMode || !isHidden(id))
  const field = (id: string, [value, onChange]: ContactField, style = CONTACT_COPY, as: 'span' | 'p' | 'h2' = 'span') =>
    <ET id={id} as={as} value={value} onChange={onChange} editMode={editMode} style={style} />
  const copyField = (id: string, style = CONTACT_COPY, as: 'span' | 'p' = 'p') => field(id, [copy[id], value => onCopy(id, value)], style, as)
  const changePhoto = (next: string) => {
    if (photo) URL.revokeObjectURL(photo)
    setPhoto(next)
    setShowStreet(false)
  }
  const editableUrl = (label: string, [value, onChange]: ContactField) => <label className="grid gap-1 text-sm">{label}
    <input type="url" value={value} onChange={event => onChange(event.target.value)} className={blockControl} />
  </label>

  return <section id="contacto" className={`relative bg-[#15120e] bg-[radial-gradient(ellipse_at_bottom_right,#292116,transparent_65%)] px-6 pt-[clamp(44px,5vw,80px)] text-[#f5f0e8] sm:px-10 ${editMode ? 'pb-44' : 'pb-[clamp(48px,5vw,80px)]'}`}>
    <SectionBackdrop src={background[0]} />
    {editMode && <BgEditOverlay src={background[0]} onSrc={background[1]} label="Cambiar fondo de Contacto" />}
    <div className="relative z-[2] mx-auto grid max-w-[1280px] items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)] lg:grid-rows-[auto_1fr] lg:gap-x-[clamp(2rem,6vw,7rem)]">
      <header className="grid min-w-0 justify-items-center gap-3 text-center lg:col-start-2 lg:row-start-1 lg:pt-4">
        <div className="flex max-w-full items-center gap-2">
          <Ornament id="contacto-heading-line" label="Contacto · línea izquierda de la etiqueta" color="#bf9f6b" opacity={75} className="h-px w-4 shrink-0 sm:w-6" />
          {field('contacto-label', kicker, { ...CONTACT_COPY, lineHeight: 1.3, letterSpacing: '0.075em', textTransform: 'uppercase', color: '#e0c497', textAlign: 'center' })}
          <Ornament id="contacto-kicker-line-right" label="Contacto · línea derecha de la etiqueta" color="#bf9f6b" opacity={75} className="h-px w-4 shrink-0 sm:w-6" />
        </div>
        {field('contacto-title', title, { fontFamily: "'Playfair Display', serif", fontSize: 'clamp(2rem,3.4vw,3.5rem)', fontWeight: 600, lineHeight: 1.12, textWrap: 'balance', color: '#fff4e7', textAlign: 'center' }, 'h2')}
        {copyField('contact-intro', { ...CONTACT_COPY, maxWidth: '44ch', fontSize: '15px', textAlign: 'center' })}
      </header>

      <div className="min-w-0 overflow-hidden rounded-xl border border-[#786448]/70 bg-[#211b14] lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 font-sans text-sm">
          <span className="font-medium tracking-wide text-[#e9d8bf] uppercase">{t('Sede central')}{isVisible('contact-city') && ` · ${city[0].split(/\s+-\s+/)[0]}`}</span>
          {isVisible('contact-hours') && <span className="inline-flex items-center gap-1.5 text-[#b1dbb2]"><span aria-hidden="true" className="size-2 rounded-full bg-[#80b887]" />{t(copy['contact-hours'])}</span>}
        </div>
        {canShowMap && <div className="relative h-[clamp(19rem,69vw,35rem)] bg-[#33291e] lg:h-[clamp(25rem,43vw,35rem)]">
          <Ornament id="contact-map-frame" label="Contacto · marco de la sede" shape="frame" opacity={12} className="absolute inset-0 z-[1]" />
          {photo && !showStreet ? <>
            <div {...pan} className={`absolute inset-0 overflow-hidden ${editMode ? 'touch-none cursor-grab active:cursor-grabbing' : ''}`}>
              <SiteImage src={photo} alt="Fachada de Funeraria Jesús Nazareno" draggable={false} className="size-full object-cover" style={imageTransform(adjustment.fit, 50)} />
            </div>
            {route && <a href={route} target="_blank" rel="noopener noreferrer" className={`${CONTACT_ACTION} absolute right-3 bottom-3 z-[2] bg-[#201b13] sm:right-4 sm:bottom-4`}><ContactGlyph kind="map" small /> {t('Ver ubicación')}</a>}
          </> : validEmbed ? <iframe title={t('Vista de calle de Funeraria Jesús Nazareno')} src={validEmbed} className="block size-full border-0 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#efc98d]" allowFullScreen loading="lazy" />
            : <div className="grid size-full place-items-center px-4 text-center text-sm text-[#e3d6c6]">{t('Vista de calle no disponible. Puede abrir la ubicación en Google Maps.')}</div>}
        </div>}
        <div className="grid gap-2 border-t border-[#786448]/60 bg-[#282117] p-3 sm:p-4 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
          <div className="flex min-w-0 items-center gap-2.5">
            <ContactGlyph kind="map" />
            <div className="min-w-0">
              {field('contact-address', address, { ...CONTACT_COPY, fontSize: '15px', fontWeight: 600, color: '#fff1dc' }, 'p')}
              {field('contact-city', city, CONTACT_COPY, 'p')}
            </div>
          </div>
          {route && isVisible('contact-map') && <a href={route} target="_blank" rel="noopener noreferrer" className={`${CONTACT_ACTION} w-fit max-w-full`}
            style={designFor('contact-map')}>{t(routeLabel[0])} <span aria-hidden="true">→</span></a>}
          {canShowMap && photo && <button type="button" aria-pressed={showStreet} onClick={() => setShowStreet(value => !value)} className={`${CONTACT_ACTION} w-fit xl:col-span-2`}>
            {t(showStreet ? 'Volver a la foto' : 'Ver vista de calle')}
          </button>}
        </div>
        {editMode && <div className="grid gap-3 border-t border-[#786448]/65 bg-[#211a13] p-4">
          {isVisible('contact-map') && <>
            {field('contact-map', routeLabel)}
            {editableUrl('URL de la ubicación en Google Maps', mapUrl)}
          </>}
          {canShowMap && <>
            {editableUrl('URL de la vista de calle integrada', embedUrl)}
            <label className="grid gap-1 text-sm">Subir foto de la fachada
              <input type="file" accept="image/*" className={`${blockControl} min-w-0`} onChange={event => {
                const file = event.currentTarget.files?.[0]
                if (file) changePhoto(URL.createObjectURL(file))
                event.currentTarget.value = ''
              }} />
            </label>
            {photo && <>
              <ImageFitControls {...adjustment} label="Ajustar foto de la fachada" />
              <button type="button" className={`w-fit ${originalActionClass}`} onClick={() => changePhoto('')}>Quitar foto de la fachada</button>
            </>}
            <div><RemoveOriginal id="block-contact-embed" label="vista de la sede">Quitar vista de la sede</RemoveOriginal></div>
          </>}
        </div>}
      </div>

      <div className="grid min-w-0 gap-3 lg:col-start-2 lg:row-start-2">
        {CONTACT_METHODS.map(method => {
          const { id, kind } = method
          if (isRemoved(`block-${id}`)) return null
          const link = kind === 'phone' ? callHref : kind === 'whatsapp' ? whatsappDigits ? `https://wa.me/${whatsappDigits}` : callHref : ''
          const onWhatsApp = kind === 'whatsapp' && Boolean(whatsappDigits)
          return <article key={id} data-text-boundary className={`grid min-w-0 gap-2 rounded-xl border p-4 ${kind === 'phone' ? 'border-[#aa8a58] bg-[#30271b] shadow-[0_0_26px_#b3894730]' : 'border-[#786448]/65 bg-[#241e16]'}`}>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5">
              <Ornament id={`${id}-icon`} label={`Contacto · icono de ${method.title}`} color="#e0bd86" opacity={100} shape="custom" className="mt-0.5 grid size-8 place-items-center">
                <ContactGlyph kind={kind} />
              </Ornament>
              <div className="grid min-w-0 gap-0.5">
                {kind === 'whatsapp' ? <p className="font-sans text-sm tracking-wide text-[#e0c497] uppercase">{t('Canal directo WhatsApp')}</p>
                  : copyField(id, { ...CONTACT_COPY, letterSpacing: '0.055em', textTransform: 'uppercase', color: '#e0c497' })}
                <div className="flex flex-wrap items-baseline gap-x-1.5 font-sans text-base font-semibold text-[#fff4e7]">
                  <h3>{t(method.title)}{kind === 'phone' && phone[0].trim() && isVisible('contact-phone') ? ':' : ''}</h3>
                  {kind === 'phone' && <div className={editMode ? 'w-full' : undefined}>{field('contact-phone', phone, { ...CONTACT_COPY, fontSize: '16px', fontWeight: 600, color: '#fff4e7' })}</div>}
                </div>
                {copyField(method.note)}
                {kind === 'phone' && editMode && copyField('contact-hours')}
                {kind === 'whatsapp' && (editMode ? <label className="mt-1 grid gap-1 text-sm">Número de WhatsApp con código de país
                  <input type="tel" value={whatsapp[0]} onChange={event => whatsapp[1](event.target.value)} className={blockControl} placeholder="+56 …" />
                </label> : !whatsappDigits && <p className="text-sm text-[#e3d6c6]">{t('WhatsApp aún no configurado.')}</p>)}
                {editMode && <div><RemoveOriginal id={`block-${id}`} label={`cuadro de ${method.title}`}>Quitar cuadro</RemoveOriginal></div>}
              </div>
            </div>
            {link && 'action' in method && <a href={link} target={onWhatsApp ? '_blank' : undefined} rel={onWhatsApp ? 'noopener noreferrer' : undefined} className={`${CONTACT_ACTION} w-full`}>
              <ContactGlyph kind={onWhatsApp ? 'whatsapp' : 'phone'} small /> {t(kind === 'whatsapp' && !onWhatsApp ? 'Consultar por teléfono' : method.action)}
            </a>}
          </article>
        })}
        {canShowMap && <a href={CONTACT_STREET_URL} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-11 w-fit items-center justify-self-center rounded-sm px-2 text-center text-sm text-[#e3d6c6] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#efc98d]">
          {t('Abrir vista de calle en Google Maps')}
        </a>}
      </div>
    </div>
  </section>
}

const CONVENIO_ICONS = [
  'M12 3 5 7v6c0 4 3 6 7 8 4-2 7-4 7-8V7L12 3Zm0 6v7m-3-3.5h6',
  'M3 9h18L12 3 3 9Zm1 11h16M3 22h18M6 10v8m4-8v8m4-8v8m4-8v8',
  'M12 2 6 5v4c0 4 2 6 6 8 4-2 6-4 6-8V5l-6-3Zm-2.6 7.4 1.7 1.7 3.6-3.6M3 11v5l4 4v2m14-11v5l-4 4v2',
  'M5 4c2 1 4 1 7-1 3 2 5 2 7 1v9c0 4-3 6-7 8-4-2-7-4-7-8V4Zm3 12 8-7m-8 0 8 7',
  'M12 2c2 2 5 2 8 2v8c0 4-3 7-8 10-5-3-8-6-8-10V4c3 0 6 0 8-2Zm0 5 1.5 3.2 3.5.4-2.5 2.5.6 3.4-3.1-1.7-3.1 1.7.6-3.4L7 10.6l3.5-.4L12 7Z',
]

function ConvenioEditCard({ c, index, editMode, onChange }: {
  c: Convenio; index: number; editMode: boolean
  onChange: (field: keyof Convenio, value: string) => void
}) {
  const { isRemoved } = useContext(TextDesignContext)
  if (isRemoved(`block-convenio-${index}`)) return null
  return (
    <article data-text-boundary className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 rounded-xl border border-[#816b48]/55 bg-[#241e16] p-3.5 sm:gap-x-4 sm:p-4">
      <Ornament id={`convenio-${index}-cross`} label={`Convenios · icono de ${c.name}`} color="#d8b77e" opacity={100} shape="custom"
        className="mt-1 grid size-11 place-items-center rounded-full border border-[#9d8156]/70 bg-[#34291c] sm:size-13">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 sm:size-7" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
          <path d={CONVENIO_ICONS[index] ?? CONVENIO_ICONS[1]} />
        </svg>
      </Ornament>
      <div className="grid min-w-0 gap-0.5">
          {(c.category || editMode) && <div className="mb-1 w-fit max-w-full rounded-full border border-[#8e754e]/60 bg-[#392e20] px-2.5">
            <ET id={`convenio-${index}-category`} value={c.category ?? ''} onChange={v => onChange('category', v)} editMode={editMode}
              style={{ fontSize: '12px', lineHeight: 1.45, color: '#f0d1a0' }} />
          </div>}
          <ET id={`convenio-${index}-name`} as="h3" value={c.name} onChange={v => onChange('name', v)} editMode={editMode}
            style={{ fontFamily: "'Playfair Display', serif", fontSize: '18px', fontWeight: 500, color: '#fff4e7', lineHeight: 1.3 }} />
          <ET id={`convenio-${index}-desc`} as="p" value={c.desc} onChange={v => onChange('desc', v)} editMode={editMode} multiline
            style={{ fontFamily: "'Crimson Text', serif", fontSize: '16px', color: '#e3d6c6', lineHeight: 1.4 }} />
      </div>
      {editMode && <div className="col-span-2 mt-3 grid min-w-0 gap-2 border-t border-[#816b48]/60 pt-3 sm:col-span-1 sm:col-start-2">
        <div>
          <RemoveOriginal id={`block-convenio-${index}`} label={`convenio ${c.name}`}>Eliminar convenio</RemoveOriginal>
        </div>
      </div>}
    </article>
  )
}
