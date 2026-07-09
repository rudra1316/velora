import { useRef, useEffect } from 'react'
import TextFormatToolbar from './TextFormatToolbar.jsx'
import { cssFontFamily, detectFontForText } from '../../utils/pdfEditorFonts.js'

export default function EditableTextBlock({
  block, selected, activeTool, onSelect, onChange, onDuplicate, onDelete, onDragStart,
}) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || document.activeElement === el) return
    if (el.textContent !== block.text) el.textContent = block.text
  }, [block.text, block.id])

  return (
    <div className="absolute max-w-[95%]" style={{ left: block.x, top: block.y, minWidth: Math.min(block.width, 280) }}>
      {selected && (
        <TextFormatToolbar
          block={block}
          style={{ left: 0, top: -48, minWidth: 280, maxWidth: 'min(100vw - 2rem, 420px)' }}
          onChange={onChange}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      )}
      <div
        ref={ref}
        contentEditable={selected && activeTool === 'select'}
        suppressContentEditableWarning
        onClick={e => { e.stopPropagation(); onSelect() }}
        onMouseDown={e => { if (activeTool === 'select' && e.button === 0) onDragStart(e) }}
        onTouchStart={e => {
          if (activeTool === 'select' && e.touches.length === 1) {
            e.preventDefault()
            e.stopPropagation()
            onSelect()
            onDragStart(e)
          }
        }}
        onInput={e => {
          const text = e.currentTarget.textContent || ''
          onChange({
            text,
            modified: true,
            fontFamily: detectFontForText(text),
          })
        }}
        className={`outline-none break-words word-break ${selected ? 'ring-2 ring-blue-500 bg-white/95' : 'hover:ring-1 hover:ring-blue-300 hover:bg-white/60'}`}
        style={{
          fontFamily: cssFontFamily(block.fontFamily),
          fontSize: Math.min(block.fontSize, 32),
          color: block.color,
          fontWeight: block.bold ? 700 : 400,
          fontStyle: block.italic ? 'italic' : 'normal',
          lineHeight: 1.25,
          padding: '2px 4px',
          minHeight: block.height,
          cursor: activeTool === 'select' ? 'text' : 'default',
          WebkitUserSelect: selected ? 'text' : 'none',
          userSelect: selected ? 'text' : 'none',
        }}
      />
    </div>
  )
}
