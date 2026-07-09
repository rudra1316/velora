import { X } from 'lucide-react'

export default function CloseButton({ onClick, className = '', label = 'Close' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`modal-close-btn ${className}`}
    >
      <X size={20} strokeWidth={3} />
    </button>
  )
}
