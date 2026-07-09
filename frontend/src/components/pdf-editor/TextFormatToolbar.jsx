import { Bold, Italic, Copy, Trash2, Type } from 'lucide-react'
import { FONT_OPTIONS, cssFontFamily } from '../../utils/pdfEditorFonts.js'

const SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48]

export default function TextFormatToolbar({
  block, onChange, onDuplicate, onDelete, style, docked = false,
}) {
  if (!block) return null

  const baseClass = docked
    ? 'fixed bottom-0 left-0 right-0 z-[100] rounded-none border-t border-blue-300 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-4px_24px_rgba(0,0,0,0.12)] lg:hidden'
    : 'absolute z-50 hidden lg:flex'

  return (
    <div
      style={docked ? undefined : style}
      className={`${baseClass} items-center gap-1 bg-blue-600 toolbar-scroll`}
      onMouseDown={e => e.stopPropagation()}
      onTouchStart={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
    >
      <button type="button" title="Bold"
        onClick={() => onChange({ bold: !block.bold, modified: true })}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${block.bold ? 'bg-blue-800' : 'hover:bg-blue-500'}`}>
        <Bold size={15} />
      </button>
      <button type="button" title="Italic"
        onClick={() => onChange({ italic: !block.italic, modified: true })}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${block.italic ? 'bg-blue-800' : 'hover:bg-blue-500'}`}>
        <Italic size={15} />
      </button>

      <select value={block.fontSize}
        onChange={e => onChange({ fontSize: Number(e.target.value), modified: true })}
        className="h-9 shrink-0 rounded-lg border-0 bg-blue-500 px-2 text-xs font-semibold text-white outline-none">
        {SIZES.map(s => <option key={s} value={s}>{s}px</option>)}
      </select>

      <select value={block.fontFamily}
        onChange={e => onChange({ fontFamily: e.target.value, modified: true })}
        className="h-9 max-w-[120px] shrink-0 rounded-lg border-0 bg-blue-500 px-1 text-xs font-semibold text-white outline-none"
        style={{ fontFamily: cssFontFamily(block.fontFamily) }}>
        {FONT_OPTIONS.map(f => <option key={f} value={f}>{f.replace('Noto Sans ', '')}</option>)}
      </select>

      <input type="color" value={block.color}
        onChange={e => onChange({ color: e.target.value, modified: true })}
        className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border-2 border-white/30 bg-transparent p-0"
        title="Text color" />

      <span className="mx-0.5 hidden h-6 w-px shrink-0 bg-blue-400 sm:block" />

      <button type="button" title="Duplicate" onClick={onDuplicate}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white hover:bg-blue-500">
        <Copy size={15} />
      </button>
      <button type="button" title="Delete" onClick={onDelete}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white hover:bg-red-500">
        <Trash2 size={15} />
      </button>

      <span className="hidden md:flex items-center gap-1 pl-1 text-[10px] font-bold uppercase tracking-wide text-blue-100 shrink-0">
        <Type size={10} /> Edit
      </span>
    </div>
  )
}
